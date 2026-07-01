import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

/**
 * Proxy (formerly "middleware" in Next.js < 16) — runs on every request
 * before the route handler.
 *
 * Purpose: set Cache-Control: no-store on ALL responses, including
 * Next.js's internal trailing-slash redirects (301/308). The headers()
 * config in next.config.ts does NOT apply to these internal redirects,
 * so without this proxy they get cached permanently by the browser.
 *
 * If trailingSlash is ever changed, cached 301s and 308s from the old
 * config replay alongside the new ones, creating ERR_TOO_MANY_REDIRECTS.
 * no-store ensures every request hits the server.
 *
 * Also: on the root URL "/", send Clear-Site-Data: "cache" to flush
 * any stale cached redirects from previous config versions. Visiting
 * the homepage once clears the browser cache for the entire origin.
 */

export function proxy(request: NextRequest) {
  const response = NextResponse.next()

  // Always prevent caching of redirects and pages
  response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate")

  // On the root URL, also clear the browser's cache to break any
  // pre-existing redirect loop from stale cached 308s
  if (request.nextUrl.pathname === "/") {
    response.headers.set("Clear-Site-Data", '"cache"')
  }

  return response
}

export const config = {
  // Run on all routes except static assets and NextAuth internals
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/auth).*)",
  ],
}
