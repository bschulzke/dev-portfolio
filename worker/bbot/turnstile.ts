// Server-side Turnstile check. The visitor's IP is not sent: the token alone
// is enough, and the site key's allowed hostnames are set in the dashboard.

export const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export async function verifyTurnstile(
  secret: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  // Turnstile tokens are at most 2,048 characters.
  if (!token || token.length > 2048) return false
  try {
    const res = await fetcher(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token }),
    })
    if (!res.ok) return false
    const result: unknown = await res.json()
    return (
      typeof result === 'object' &&
      result !== null &&
      (result as { success?: unknown }).success === true
    )
  } catch {
    // Fail closed: an unreachable siteverify means no session.
    return false
  }
}
