import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { observeHttpServer } from "./http-observer.ts";
import { createRequestMetrics } from "./request-metrics.ts";
import { routeOf, webRoutes } from "./routes.ts";

const appDir = fileURLToPath(new URL("../app", import.meta.url));

/** The route patterns of src/app: every folder with a page or a route handler. */
function appPatterns(dir: string, prefix: string[] = []): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const found = entries.some(
    (entry) => entry.isFile() && /^(page|route)\.tsx?$/.test(entry.name),
  )
    ? [`/${prefix.join("/")}`]
    : [];
  for (const entry of entries.filter((candidate) => candidate.isDirectory())) {
    const segment = entry.name
      .replace(/^\[\.\.\.(.+)\]$/, "{...$1}")
      .replace(/^\[(.+)\]$/, "{$1}");
    found.push(...appPatterns(join(dir, entry.name), [...prefix, segment]));
  }
  return found;
}

describe("OBS-F-13 Route pattern of a request", () => {
  it("OBS-F-13 has a route pattern for every page and route handler of src/app", () => {
    const known = new Set(webRoutes.map((route) => route.pattern));
    for (const pattern of appPatterns(appDir)) {
      assert.ok(known.has(pattern), `${pattern} is missing in routes.ts`);
    }
  });

  it("OBS-F-13 records the pattern, never the raw path or the query string", () => {
    assert.equal(routeOf("/de/legal/imprint?x=1"), "/{lang}/legal/{kind}");
    assert.equal(routeOf("/api/docs"), "/api/docs");
    assert.equal(routeOf("/api/files/7c9e6679/download"), "/api/{...path}");
    assert.equal(
      routeOf("/_next/static/chunks/a1b2.js"),
      "/_next/static/{...file}",
    );
    assert.equal(routeOf("/login?_rsc=1x2y"), "/login");
    assert.equal(routeOf("/"), "/");
    assert.equal(routeOf("/no-such-page"), "unmatched");
    assert.equal(routeOf("/s/AbCdEf123?mail=ada@example.org"), "unmatched");
  });

  it("OBS-F-12 records neither /metrics nor /health", () => {
    assert.equal(routeOf("/metrics"), undefined);
    assert.equal(routeOf("/health"), undefined);
  });
});

describe("OBS-AC-1.1 Request metric of web at /metrics (OBS-F-12, OBS-AC-1.6)", () => {
  const metrics = createRequestMetrics(false);
  let server: Server;
  let port = 0;

  function send(
    method: string,
    path: string,
    headers: Record<string, string> = {},
  ) {
    return new Promise<number>((resolve, reject) => {
      const outgoing = request(
        { host: "127.0.0.1", port, method, path, headers },
        (response) => {
          response.resume();
          response.on("end", () => resolve(response.statusCode ?? 0));
        },
      );
      outgoing.on("error", reject);
      outgoing.end();
    });
  }

  before(async () => {
    observeHttpServer(metrics);
    server = createServer((incoming, outgoing) => {
      outgoing.statusCode = incoming.url?.startsWith("/api/") ? 500 : 200;
      outgoing.end("ok");
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    port = (server.address() as AddressInfo).port;
    await send("GET", "/login");
    await send("GET", "/de/legal/imprint?ref=ada@example.org", {
      "x-forwarded-for": "203.0.113.7",
      "user-agent": "secret-agent",
    });
    await send("POST", "/api/files/AbCdEf123/download");
    await send("PROPFIND", "/no-such-page");
    await send("GET", "/metrics");
  });
  after(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("OBS-AC-1.1 counts every answered request in the histogram the alert rule reads, labelled by unit, method, route, and status", async () => {
    const text = await metrics.text();
    for (const [method, route, status] of [
      ["GET", "/login", "200"],
      ["GET", "/{lang}/legal/{kind}", "200"],
      ["POST", "/api/{...path}", "500"],
      ["_OTHER", "unmatched", "200"],
    ]) {
      const series = `http_server_request_duration_seconds_count{unit="web",http_request_method="${method}",http_route="${route}",http_response_status_code="${status}"} 1`;
      assert.ok(text.includes(series), `${series}\n---\n${text}`);
    }
    assert.match(
      text,
      /http_server_request_duration_seconds_bucket\{le="0\.005"/,
    );
    assert.match(text, /_bucket\{le="10",unit="web",/);
  });

  it("OBS-AC-1.6 holds no IP address, user agent, e-mail address, token, raw path, or query string", async () => {
    const text = await metrics.text();
    for (const secret of [
      "203.0.113.7",
      "secret-agent",
      "ada@example.org",
      "AbCdEf123",
      "imprint",
      "no-such-page",
      "?",
    ]) {
      assert.equal(text.includes(secret), false, secret);
    }
    assert.doesNotMatch(text, /http_route="\/metrics"/);
  });

  it("OBS-F-12 writes the text format of the metric store", () => {
    assert.match(metrics.contentType, /^text\/plain; version=0\.0\.4/);
  });
});
