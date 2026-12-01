import type { NextRequest } from "next/server.js";
import { errorResponse } from "./errors.ts";

// Proxy of `web` (Next.js middleware). /metrics is for the metric store only, which scrapes `web`
// directly on the internal network (OBS-NF-7). The reverse proxy already refuses /metrics
// (docker/Caddyfile); as a second guard, a request that came through it, recognisable by the
// X-Forwarded-For header it adds to every forwarded request, gets the common not-found answer.
export function proxy(request: NextRequest): Response | undefined {
  if (request.headers.has("x-forwarded-for")) {
    return errorResponse("not-found");
  }
  return undefined;
}

export const config = {
  matcher: ["/metrics", "/metrics/:path*"],
};
