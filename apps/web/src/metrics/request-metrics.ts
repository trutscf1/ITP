import {
  collectDefaultMetrics,
  Histogram,
  type Registry as PromRegistry,
  Registry,
} from "@prometheus-io/client";

// The metrics of `web` (OBS-F-12, concept observability.md §8 "Metrics"; reduced by ADR-0012 to
// metrics only, scraped by the metric store at /metrics). The request histogram keeps the names of
// the telemetry conventions, so the alert rule "High error rate" and the dashboard read it as they
// are (docker/observability/alert-rules.template.yml). Labels are the unit, the method, the route
// pattern, and the status code: nothing that names a person, a file, or a raw path (OBS-AC-1.6).

/** Bucket bounds of `http.server.request.duration` in seconds (§8). */
const durationBuckets: readonly number[] = [
  0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10,
];

/** Methods recorded by name; every other method is recorded as `_OTHER`, so no label can grow. */
const knownMethods: ReadonlySet<string> = new Set([
  "GET",
  "HEAD",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
]);

type RequestLabel =
  | "http_request_method"
  | "http_route"
  | "http_response_status_code";

export type RequestMetrics = {
  /** Records one answered request under its route pattern. */
  observe(method: string, route: string, status: number, seconds: number): void;
  /** The metrics in the text format of the metric store. */
  text(): Promise<string>;
  readonly contentType: string;
};

/**
 * A fresh set of metrics of `web` in its own registry: the Node.js default metrics (memory, CPU,
 * event-loop lag) when `defaults` is true, and the request histogram. Every series carries
 * `unit="web"`.
 */
export function createRequestMetrics(defaults: boolean): RequestMetrics {
  const registry: PromRegistry = new Registry();
  registry.setDefaultLabels({ unit: "web" });
  if (defaults) collectDefaultMetrics({ register: registry });
  const duration = new Histogram<RequestLabel>({
    name: "http_server_request_duration_seconds",
    help: "Duration of the HTTP requests answered by web, by route pattern.",
    labelNames: [
      "http_request_method",
      "http_route",
      "http_response_status_code",
    ],
    buckets: [...durationBuckets],
    registers: [registry],
  });
  return {
    observe(method, route, status, seconds) {
      const upper = method.toUpperCase();
      duration.observe(
        {
          http_request_method: knownMethods.has(upper) ? upper : "_OTHER",
          http_route: route,
          http_response_status_code: String(status),
        },
        seconds,
      );
    },
    text: () => registry.metrics(),
    contentType: registry.contentType,
  };
}

const key: unique symbol = Symbol.for("stash.web.metrics");
type MetricsHolder = { [key]?: RequestMetrics };

/**
 * The one set of metrics of the running `web` process. Next.js bundles the instrumentation hook,
 * the proxy, and the route handlers separately, so a module variable would exist once per bundle;
 * the set lives on the global object instead, and every bundle reads the same one.
 */
export function webMetrics(): RequestMetrics {
  const holder = globalThis as MetricsHolder;
  holder[key] ??= createRequestMetrics(true);
  return holder[key];
}
