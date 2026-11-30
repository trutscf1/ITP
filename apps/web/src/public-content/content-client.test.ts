import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ContentGroup, ContentGroupData } from "@stash/contracts/cms";
import { createContentClient } from "./content-client.ts";
import { httpContentSource } from "./content-source.ts";
import { legalData } from "./test-data.ts";

// Module content-client (concept public-content.md §16 content-client, PUB-F-6, PUB-F-4; tests
// PUB-T-78 to PUB-T-80, PUB-T-84, PUB-T-88). The content interface is a stub that answers per
// ContentGroupData, delays, or fails; the clock is injected, so the 60 s rule is tested without
// waiting (§16, design for testability).

const token = "w".repeat(32);
const at = (time: string) => Date.parse(`2026-12-01T${time}Z`);

/** A content interface whose answer the test changes; it counts the requests. */
function stubSource(initial: ContentGroupData) {
  const state = { answer: initial as ContentGroupData | Error, requests: 0 };
  const source = async (_group: ContentGroup) => {
    state.requests += 1;
    if (state.answer instanceof Error) throw state.answer;
    return state.answer;
  };
  return { state, source };
}

function clockAt(time: string) {
  const clock = { now: at(time) };
  return { clock, read: () => clock.now };
}

describe("content-client: reads content groups with the refresh interval", () => {
  it("PUB-T-78 PUB-F-6: a fresh client reads the group and holds it with the time of the attempt", async () => {
    const { state, source } = stubSource(legalData("Text A"));
    const { read } = clockAt("10:00:00");
    const client = createContentClient({
      source,
      refreshSeconds: 60,
      clock: read,
    });
    const result = await client.get("legal");
    assert.deepEqual(result, {
      data: legalData("Text A"),
      loadedAt: at("10:00:00"),
    });
    assert.equal(state.requests, 1);
  });

  it("PUB-T-79 PUB-F-6: 59 s after the last attempt no request is made and the held data is returned", async () => {
    const { state, source } = stubSource(legalData("Text A"));
    const { clock, read } = clockAt("10:00:00");
    const client = createContentClient({
      source,
      refreshSeconds: 60,
      clock: read,
    });
    await client.get("legal");
    state.answer = legalData("Text B");
    clock.now = at("10:00:59");
    const result = await client.get("legal");
    assert.equal(state.requests, 1);
    assert.deepEqual(result.data, legalData("Text A"));
  });

  it("PUB-AC-1.4 PUB-T-80 PUB-F-6: text B published at 10:00:00 over held text A is returned at 10:01:00", async () => {
    const { state, source } = stubSource(legalData("Text A"));
    const { clock, read } = clockAt("10:00:00");
    const client = createContentClient({
      source,
      refreshSeconds: 60,
      clock: read,
    });
    await client.get("legal");
    state.answer = legalData("Text B");
    clock.now = at("10:01:00");
    const result = await client.get("legal");
    assert.equal(state.requests, 2);
    assert.deepEqual(result, {
      data: legalData("Text B"),
      loadedAt: at("10:01:00"),
    });
  });

  it("PUB-T-84 PUB-F-6: ten calls during one running read cause one request and all get its result", async () => {
    let release: (data: ContentGroupData) => void = () => {};
    let requests = 0;
    const source = (_group: ContentGroup) => {
      requests += 1;
      return new Promise<ContentGroupData>((resolve) => {
        release = resolve;
      });
    };
    const client = createContentClient({
      source,
      refreshSeconds: 60,
      clock: () => at("10:00:00"),
    });
    const calls = Array.from({ length: 10 }, () => client.get("legal"));
    release(legalData("Text A"));
    const results = await Promise.all(calls);
    assert.equal(requests, 1);
    for (const result of results)
      assert.deepEqual(result.data, legalData("Text A"));
  });

  it("slice 3a (#182): a failed read returns no data, and the next read starts only after the refresh interval", async () => {
    const { state, source } = stubSource(legalData("Text A"));
    const { clock, read } = clockAt("10:00:00");
    const client = createContentClient({
      source,
      refreshSeconds: 60,
      clock: read,
    });
    await client.get("legal");
    state.answer = new Error("cms down");
    clock.now = at("10:01:00");
    assert.deepEqual(await client.get("legal"), {});
    state.answer = legalData("Text B");
    clock.now = at("10:01:30");
    assert.deepEqual(await client.get("legal"), {});
    assert.equal(state.requests, 2);
    clock.now = at("10:02:00");
    assert.deepEqual((await client.get("legal")).data, legalData("Text B"));
  });

  it("PUB-F-6: each content group has its own refresh time", async () => {
    const { state, source } = stubSource(legalData("Text A"));
    const client = createContentClient({
      source,
      refreshSeconds: 60,
      clock: () => at("10:00:00"),
    });
    await client.get("legal");
    await client.get("changelog");
    await client.get("legal");
    assert.equal(state.requests, 2);
  });
});

describe("content-source: the request to the content interface of cms", () => {
  function recordingFetch(answer: () => Response | Promise<Response>) {
    const requests: Array<{ url: string; authorization: string | null }> = [];
    const fetch = async (input: string | URL | Request, init?: RequestInit) => {
      requests.push({
        url: String(input),
        authorization: new Headers(init?.headers).get("authorization"),
      });
      return answer();
    };
    return { requests, fetch };
  }

  it("PUB-AC-1.3 PUB-T-88 PUB-F-4: every request carries CONTENT_ACCESS_TOKEN and asks the internal address of cms", async () => {
    const { requests, fetch } = recordingFetch(() =>
      Response.json(legalData("Text A")),
    );
    const source = httpContentSource({
      cmsUrl: "http://cms:1337/",
      token,
      timeoutMs: 2000,
      fetch,
    });
    assert.deepEqual(await source("legal"), legalData("Text A"));
    assert.deepEqual(requests, [
      {
        url: "http://cms:1337/content/legal",
        authorization: `Bearer ${token}`,
      },
    ]);
  });

  it("PUB-AC-1.3 PUB-E-2: a refused request (401) is a failed read and holds no content", async () => {
    const { fetch } = recordingFetch(() =>
      Response.json(
        { code: "not-authorized", message: "The request is not authorized." },
        { status: 401 },
      ),
    );
    const source = httpContentSource({
      cmsUrl: "http://cms:1337",
      token,
      timeoutMs: 2000,
      fetch,
    });
    await assert.rejects(source("legal"), /401/);
  });

  it("PUB-F-4: an answer that is not the content group asked for is a failed read", async () => {
    const { fetch } = recordingFetch(() =>
      Response.json({ ...legalData("x"), group: "help" }),
    );
    const source = httpContentSource({
      cmsUrl: "http://cms:1337",
      token,
      timeoutMs: 2000,
      fetch,
    });
    await assert.rejects(source("legal"));
    const broken = recordingFetch(() => Response.json({ group: "legal" }));
    await assert.rejects(
      httpContentSource({
        cmsUrl: "http://cms:1337",
        token,
        timeoutMs: 2000,
        fetch: broken.fetch,
      })("legal"),
    );
  });

  it("PUB-F-6: a request that takes longer than CONTENT_TIMEOUT_MS fails", async () => {
    const fetch = (_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(init.signal?.reason),
        );
      });
    const source = httpContentSource({
      cmsUrl: "http://cms:1337",
      token,
      timeoutMs: 100,
      fetch,
    });
    const started = Date.now();
    await assert.rejects(source("legal"));
    assert.ok(Date.now() - started < 2000);
  });
});
