// Route patterns of `web` for the request metric (OBS-F-13, OBS-AC-1.6): a request is recorded
// under the pattern of the route it matches, every path parameter written as `{name}`, never under
// its raw path or query string. A request that matches no route gets `unmatched`. The table
// mirrors the folders of src/app; the test `routes.test.ts` fails when a page or route handler is
// added there without a row here.

/** One route of `web`: its pattern and the path segments it matches (`{name}` matches any one). */
type Route = { pattern: string; segments: readonly string[]; rest: boolean };

function route(pattern: string): Route {
  const segments = pattern.split("/").filter((segment) => segment !== "");
  const last = segments.at(-1) ?? "";
  return { pattern, segments, rest: last.startsWith("{...") };
}

/**
 * Pages and route handlers of src/app, then the files Next.js serves itself. Static segments are
 * listed before dynamic ones of the same length, as Next.js matches them.
 */
export const webRoutes: readonly Route[] = [
  route("/"),
  route("/login"),
  route("/register"),
  route("/link-invalid"),
  route("/metrics"),
  route("/api/docs"),
  route("/{lang}/legal/{kind}"),
  route("/api/{...path}"),
  route("/favicon.ico"),
  route("/_next/image"),
  route("/_next/static/{...file}"),
];

/** Paths that are never recorded: the metric endpoint itself and the health endpoint (OBS-F-12). */
const notRecorded: ReadonlySet<string> = new Set(["/metrics", "/health"]);

function matches(candidate: Route, segments: readonly string[]): boolean {
  if (candidate.rest) {
    const fixed = candidate.segments.length - 1;
    return (
      segments.length > fixed &&
      candidate.segments
        .slice(0, fixed)
        .every((part, index) => part === segments[index])
    );
  }
  return (
    segments.length === candidate.segments.length &&
    candidate.segments.every(
      (part, index) => part.startsWith("{") || part === segments[index],
    )
  );
}

/**
 * The route pattern of a request target such as `/de/legal/imprint?x=1`, `unmatched` when no route
 * matches, or `undefined` when the request is not recorded at all. The query string and the raw
 * path never leave this function.
 */
export function routeOf(target: string): string | undefined {
  const path = target.split(/[?#]/, 1)[0] ?? "";
  if (notRecorded.has(path)) return undefined;
  const segments = path.split("/").filter((segment) => segment !== "");
  return (
    webRoutes.find((candidate) => matches(candidate, segments))?.pattern ??
    "unmatched"
  );
}
