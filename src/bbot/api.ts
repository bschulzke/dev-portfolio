// The browser side of B-Bot's two endpoints. The browser only ever calls this
// site's /api/*; the Anthropic key stays in the Worker.

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

/** Events the Worker streams from /api/chat, one per server-sent event. */
export type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'error'; message: string }
  | { type: 'done'; truncated: boolean }

/** Error codes the Worker sends, plus `network` and `stream` for failures in between. */
export type BBotErrorCode =
  | 'budget'
  | 'unavailable'
  | 'turns'
  | 'rateLimited'
  | 'session'
  | 'invalid'
  | 'turnstile'
  | 'reply'
  | 'network'
  | 'stream'

export const FALLBACK_MESSAGE = 'B-Bot is unavailable right now. Try again later.'

export class BBotError extends Error {
  constructor(
    readonly code: BBotErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'BBotError'
  }
}

export type Fetch = (input: string, init: RequestInit) => Promise<Response>

function toEvent(data: string): ChatEvent | undefined {
  let value: unknown
  try {
    value = JSON.parse(data)
  } catch {
    return undefined
  }
  if (typeof value !== 'object' || value === null) return undefined
  const event = value as Record<string, unknown>
  if (event.type === 'text' && typeof event.text === 'string') {
    return { type: 'text', text: event.text }
  }
  if (event.type === 'error' && typeof event.message === 'string') {
    return { type: 'error', message: event.message }
  }
  if (event.type === 'done') return { type: 'done', truncated: event.truncated === true }
  return undefined
}

/**
 * An incremental server-sent-events parser: feed it decoded text as it
 * arrives, in chunks split anywhere, and it returns the complete events.
 */
export function createEventParser(): { push(chunk: string): ChatEvent[] } {
  let buffer = ''
  return {
    push(chunk) {
      buffer += chunk.replace(/\r\n?/g, '\n')
      const events: ChatEvent[] = []
      let end: number
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        const data = block
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(line.startsWith('data: ') ? 6 : 5))
          .join('\n')
        const event = data ? toEvent(data) : undefined
        if (event) events.push(event)
      }
      return events
    },
  }
}

async function errorFrom(response: Response): Promise<BBotError> {
  try {
    const body = (await response.json()) as { error?: unknown; message?: unknown }
    if (typeof body.error === 'string' && typeof body.message === 'string') {
      return new BBotError(body.error as BBotErrorCode, body.message)
    }
  } catch {
    // Not JSON: fall through to the generic message.
  }
  return new BBotError('unavailable', FALLBACK_MESSAGE)
}

async function post(fetchFn: Fetch, path: string, body: unknown, token?: string) {
  try {
    return await fetchFn(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new BBotError(
      'network',
      'B-Bot couldn’t be reached. Check your connection and try again.',
    )
  }
}

/** Trades a Turnstile token for a B-Bot session token. */
export async function startSession(fetchFn: Fetch, turnstileToken: string): Promise<string> {
  const response = await post(fetchFn, '/api/session', { token: turnstileToken })
  if (!response.ok) throw await errorFrom(response)
  const body = (await response.json()) as { token?: unknown }
  if (typeof body.token !== 'string') throw new BBotError('unavailable', FALLBACK_MESSAGE)
  return body.token
}

/**
 * Sends the conversation and streams the reply into `onText`. Resolves when the
 * reply is complete; throws a BBotError if it is refused or breaks off.
 */
export async function streamReply(
  fetchFn: Fetch,
  sessionToken: string,
  messages: ChatMessage[],
  onText: (text: string) => void,
): Promise<{ truncated: boolean }> {
  const response = await post(fetchFn, '/api/chat', { messages }, sessionToken)
  if (!response.ok) throw await errorFrom(response)
  if (!response.body) throw new BBotError('stream', FALLBACK_MESSAGE)

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  const parser = createEventParser()
  for (;;) {
    let chunk: ReadableStreamReadResult<string>
    try {
      chunk = await reader.read()
    } catch {
      throw new BBotError('stream', 'B-Bot’s reply broke off. Try asking again.')
    }
    if (chunk.done) break
    for (const event of parser.push(chunk.value)) {
      if (event.type === 'text') onText(event.text)
      else if (event.type === 'error') throw new BBotError('reply', event.message)
      else return { truncated: event.truncated }
    }
  }
  // The stream ended without a `done` event.
  throw new BBotError('stream', 'B-Bot’s reply broke off. Try asking again.')
}
