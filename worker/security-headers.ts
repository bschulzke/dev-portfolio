/**
 * Security headers for responses produced by the Worker script (/api/*).
 * Static assets get theirs from public/_headers, which only applies to asset
 * responses. A unit test keeps the two in step.
 */
export const securityHeaders: Readonly<Record<string, string>> = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src https://challenges.cloudflare.com https://bschulzke.github.io/connect-4-vue/; frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'",
}
