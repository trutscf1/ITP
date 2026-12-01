import { subscribe } from "node:diagnostics_channel";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { RequestMetrics } from "./request-metrics.ts";
import { routeOf } from "./routes.ts";

// How `web` sees every request it answers (OBS-F-12). Node.js publishes the start of each request
// and the end of each response of its HTTP server on two diagnostics channels; Next.js serves pages,
// route handlers, and its own files through that server. Listening there gives the final status
// code and the full duration of every request, also of pages and of errors Next.js answers itself,
// which neither the proxy (it runs before the route and never sees the response) nor a wrapper
// around each route handler (it misses pages) could. Nothing here waits for the metric store:
// recording only updates counters in memory, so web runs the same without it (OBS-AC-1.7).

type ServerMessage = { request: IncomingMessage; response: ServerResponse };

/** Start time and target of each request, taken before Next.js can rewrite `request.url`. */
type Started = { at: bigint; target: string };

const marker: unique symbol = Symbol.for("stash.web.http-observer");
type ObserverHolder = { [marker]?: true };

/**
 * Records every answered request of this process's HTTP servers in `metrics`. A second call in the
 * same process does nothing (the development server loads the hook again after a change).
 */
export function observeHttpServer(metrics: RequestMetrics): void {
  const holder = globalThis as ObserverHolder;
  if (holder[marker]) return;
  holder[marker] = true;

  const started = new WeakMap<IncomingMessage, Started>();
  subscribe("http.server.request.start", (message) => {
    const { request } = message as ServerMessage;
    started.set(request, {
      at: process.hrtime.bigint(),
      target: request.url ?? "/",
    });
  });
  subscribe("http.server.response.finish", (message) => {
    const { request, response } = message as ServerMessage;
    const start = started.get(request);
    if (!start) return;
    started.delete(request);
    const route = routeOf(start.target);
    if (route === undefined) return;
    const seconds = Number(process.hrtime.bigint() - start.at) / 1e9;
    metrics.observe(
      request.method ?? "GET",
      route,
      response.statusCode,
      seconds,
    );
  });
}
