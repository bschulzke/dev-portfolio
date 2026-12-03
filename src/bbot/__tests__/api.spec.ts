import { describe, expect, it } from 'vitest'

import { BBotError, createEventParser, startSession, streamReply, type Fetch } from '../api'

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } })
}

const event = (data: unknown) => `data: ${JSON.stringify(data)}\n\n`

describe('createEventParser', () => {
  it('reassembles events split across chunks at any point', () => {
    const stream =
      event({ type: 'text', text: 'Hello' }) + event({ type: 'done', truncated: false })
    for (let cut = 0; cut <= stream.length; cut++) {
      const parser = createEventParser()
      const events = [...parser.push(stream.slice(0, cut)), ...parser.push(stream.slice(cut))]
      expect(events).toEqual([
        { type: 'text', text: 'Hello' },
        { type: 'done', truncated: false },
      ])
    }
  })

  it('accepts CRLF line endings and skips malformed or unknown events', () => {
    const parser = createEventParser()
    expect(
      parser.push(
        'data: {"type":"text","text":"a"}\r\n\r\n' +
          'data: not json\n\n' +
          'data: {"type":"other"}\n\n' +
          ': comment\n\n' +
          'data: {"type":"text","text":7}\n\n',
      ),
    ).toEqual([{ type: 'text', text: 'a' }])
  })
})

describe('streamReply', () => {
  const messages = [{ role: 'user' as const, content: 'Hi' }]

  it('sends the history with the session token and streams text', async () => {
    let request: { input: string; init: RequestInit } | undefined
    const fetchFn: Fetch = async (input, init) => {
      request = { input, init }
      return sseResponse([
        event({ type: 'text', text: 'Ben ' }),
        event({ type: 'text', text: 'built it.' }) + event({ type: 'done', truncated: true }),
      ])
    }
    const text: string[] = []
    const result = await streamReply(fetchFn, 'tok', messages, (t) => text.push(t))

    expect(result).toEqual({ truncated: true })
    expect(text.join('')).toBe('Ben built it.')
    expect(request?.input).toBe('/api/chat')
    expect(request?.init.method).toBe('POST')
    expect(new Headers(request?.init.headers).get('Authorization')).toBe('Bearer tok')
    expect(JSON.parse(request?.init.body as string)).toEqual({ messages })
  })

  it('throws the server message for a refused request', async () => {
    const fetchFn: Fetch = async () =>
      Response.json({ error: 'budget', message: 'Done for today.' }, { status: 503 })
    await expect(streamReply(fetchFn, 'tok', messages, () => {})).rejects.toEqual(
      new BBotError('budget', 'Done for today.'),
    )
  })

  it('throws an error event as a reply error', async () => {
    const fetchFn: Fetch = async () =>
      sseResponse([event({ type: 'error', message: 'Can’t help.' }), event({ type: 'done' })])
    await expect(streamReply(fetchFn, 'tok', messages, () => {})).rejects.toMatchObject({
      code: 'reply',
      message: 'Can’t help.',
    })
  })

  it('treats a stream that ends without done as broken off', async () => {
    const fetchFn: Fetch = async () => sseResponse([event({ type: 'text', text: 'Ben' })])
    await expect(streamReply(fetchFn, 'tok', messages, () => {})).rejects.toMatchObject({
      code: 'stream',
    })
  })

  it('reports network failures and non-JSON errors without crashing', async () => {
    await expect(
      streamReply(
        async () => {
          throw new TypeError('Failed to fetch')
        },
        'tok',
        messages,
        () => {},
      ),
    ).rejects.toMatchObject({ code: 'network' })
    await expect(
      streamReply(
        async () => new Response('Bad gateway', { status: 502 }),
        'tok',
        messages,
        () => {},
      ),
    ).rejects.toMatchObject({ code: 'unavailable' })
  })
})

describe('startSession', () => {
  it('trades the Turnstile token for a session token', async () => {
    let body: unknown
    const fetchFn: Fetch = async (_input, init) => {
      body = JSON.parse(init.body as string)
      return Response.json({ token: 'session', expiresAt: 1 })
    }
    expect(await startSession(fetchFn, 'turnstile')).toBe('session')
    expect(body).toEqual({ token: 'turnstile' })
  })
})
