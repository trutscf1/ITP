import { connection } from "next/server.js";
import { webMetrics } from "../../metrics/request-metrics.ts";

// GET /metrics: the metrics of `web` in the text format of the metric store (OBS-F-12, ADR-0012).
// Only the metric store reaches it, on the internal network; the reverse proxy and src/proxy.ts
// refuse it from outside (OBS-NF-7). connection() marks the request dynamic, so every scrape gets
// the current values.
export async function GET(_request: Request): Promise<Response> {
  await connection();
  const metrics = webMetrics();
  return new Response(await metrics.text(), {
    status: 200,
    headers: {
      "content-type": metrics.contentType,
      "cache-control": "no-store",
    },
  });
}
