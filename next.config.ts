import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  trailingSlash: true,
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // Prevent browsers from caching redirect responses.
  // Without this, a trailing-slash redirect (301) or a trailing-slash-strip
  // redirect (308) gets cached permanently by the browser. If the
  // trailingSlash config ever changes, the browser replays the OLD cached
  // redirect alongside the NEW one, creating an infinite loop
  // (ERR_TOO_MANY_REDIRECTS). no-store ensures every request hits the server.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
        ],
      },
      // The root URL sends Clear-Site-Data to flush any stale cached
      // redirects from previous config versions. Visiting the homepage
      // once clears the browser cache for the entire origin, breaking
      // any pre-existing redirect loop without requiring the user to
      // manually clear their cache.
      {
        source: "/",
        headers: [
          { key: "Clear-Site-Data", value: '"cache"' },
        ],
      },
    ];
  },
};

export default nextConfig;
