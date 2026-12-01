// Instrumentation hook of Next.js: runs once when the server process of `web` starts, before it
// answers requests (OBS-F-12). It starts recording every answered request in the metrics that
// /metrics serves. The edge runtime has no HTTP server of its own, so the hook does nothing there.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { observeHttpServer } = await import("./metrics/http-observer.ts");
  const { webMetrics } = await import("./metrics/request-metrics.ts");
  observeHttpServer(webMetrics());
}
