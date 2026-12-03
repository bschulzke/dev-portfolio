// Session tokens: issued after a Turnstile check passes, carried by every chat
// request. A token is base64url(JSON payload) + "." + base64url(HMAC-SHA256).

export interface Session {
  /** Random ID; the ledger counts turns against it. */
  sid: string
  /** Expiry, in epoch seconds. */
  exp: number
}

const encoder = new TextEncoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return undefined
  const padded =
    text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4)
  try {
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
  } catch {
    return undefined
  }
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  if (secret.length < 32) throw new Error('SESSION_SIGNING_KEY must be at least 32 characters')
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export async function issueSession(
  secret: string,
  nowSeconds: number,
  ttlSeconds: number,
): Promise<{ token: string; session: Session }> {
  const session: Session = { sid: crypto.randomUUID(), exp: nowSeconds + ttlSeconds }
  const payload = toBase64Url(encoder.encode(JSON.stringify(session)))
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(payload))
  return { token: `${payload}.${toBase64Url(new Uint8Array(signature))}`, session }
}

/** Returns the session if the token is authentic and unexpired, else undefined. */
export async function verifySession(
  secret: string,
  token: string,
  nowSeconds: number,
): Promise<Session | undefined> {
  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra !== undefined) return undefined
  const signatureBytes = fromBase64Url(signature)
  const payloadBytes = fromBase64Url(payload)
  if (!signatureBytes || !payloadBytes) return undefined

  // crypto.subtle.verify compares in constant time.
  const valid = await crypto.subtle.verify(
    'HMAC',
    await hmacKey(secret),
    signatureBytes,
    encoder.encode(payload),
  )
  if (!valid) return undefined

  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(payloadBytes))
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as Session).sid !== 'string' ||
      typeof (parsed as Session).exp !== 'number'
    ) {
      return undefined
    }
    const session = parsed as Session
    return session.exp > nowSeconds ? { sid: session.sid, exp: session.exp } : undefined
  } catch {
    return undefined
  }
}
