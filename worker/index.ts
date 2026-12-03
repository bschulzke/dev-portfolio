import { securityHeaders } from './security-headers.ts'

/** The static-assets binding configured in wrangler.jsonc. */
export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
}

function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/')
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...securityHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url)

    // B-Bot's backend arrives in build step 3. Until then every API route is a stub.
    if (isApiPath(pathname)) {
      return json({ error: 'not_implemented' }, 501)
    }

    // run_worker_first only routes /api/* here, so this is a safety net.
    return env.ASSETS.fetch(request)
  },
}
