import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ContentGroup, ContentGroupData } from "@stash/contracts/cms";
import { createContentClient } from "./content-client.ts";
import { fileContentSource } from "./content-source.ts";
import { legalData } from "./test-data.ts";

// Module content-client (concept public-content.md §16 content-client, PUB-F-6; tests PUB-T-78 to
// PUB-T-80, PUB-T-84) and the file source of the content (#184). The source is a stub that answers
// per ContentGroupData, delays, or fails; the clock is injected, so the 60 s rule is tested without
// waiting (§16, design for testability).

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

  it("PUB-AC-1.4 PUB-T-80 PUB-F-6: text B saved at 10:00:00 over held text A is returned at 10:01:00", async () => {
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
    state.answer = new Error("files unreadable");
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

describe("content-source: the legal pages as Markdown files (#184)", () => {
  /** A file system stub: the files by path, with forward slashes; every other path is missing. */
  function filesAt(files: Record<string, string>) {
    const reads: string[] = [];
    const readText = async (path: string) => {
      const key = path.replaceAll("\\", "/");
      reads.push(key);
      const text = files[key];
      if (text === undefined) {
        throw Object.assign(new Error(`ENOENT: ${key}`), { code: "ENOENT" });
      }
      return text;
    };
    return { reads, readText };
  }

  it("PUB-F-24: reads each legal page from <directory>/legal/<language>/<kind>.md with its title line", async () => {
    const { reads, readText } = filesAt({
      "content/legal/de/privacy.md":
        "# Datenschutz\n\n## Verantwortlicher\n\nText.\n",
      "content/legal/en/privacy.md": "# Privacy policy\r\n\r\nText.\r\n",
    });
    const data = await fileContentSource({ directory: "content", readText })(
      "legal",
    );
    assert.equal(data.group, "legal");
    assert.deepEqual(
      data.legalPages.map((page) => [page.kind, page.text]),
      [
        [
          "privacy",
          {
            de: { title: "Datenschutz", body: "## Verantwortlicher\n\nText." },
            en: { title: "Privacy policy", body: "Text." },
          },
        ],
      ],
    );
    assert.ok(reads.includes("content/legal/de/imprint.md"));
    assert.ok(reads.includes("content/legal/en/terms.md"));
  });

  it("PUB-U-4: a language without a file is not published, so only the German version is held", async () => {
    const { readText } = filesAt({
      "content/legal/de/imprint.md": "# Impressum\n\nText",
    });
    const data = await fileContentSource({ directory: "content", readText })(
      "legal",
    );
    assert.deepEqual(data.legalPages[0]?.text, {
      de: { title: "Impressum", body: "Text" },
    });
  });

  it("PUB-F-25: without any file the legal group is empty, so the built-in legal text shows", async () => {
    const { readText } = filesAt({});
    const data = await fileContentSource({ directory: "content", readText })(
      "legal",
    );
    assert.deepEqual(data.legalPages, []);
  });

  it("#184: a file without its title line, or one that cannot be read, is a failed read", async () => {
    const untitled = filesAt({ "content/legal/de/terms.md": "Text only" });
    await assert.rejects(
      fileContentSource({ directory: "content", readText: untitled.readText })(
        "legal",
      ),
      /title line/,
    );
    const broken = fileContentSource({
      directory: "content",
      readText: async () => {
        throw Object.assign(new Error("denied"), { code: "EACCES" });
      },
    });
    await assert.rejects(broken("legal"), /denied/);
  });

  it("#184: the groups other than legal have no files yet and are empty", async () => {
    const { reads, readText } = filesAt({});
    const data = await fileContentSource({ directory: "content", readText })(
      "help",
    );
    assert.equal(data.group, "help");
    assert.deepEqual(data.helpArticles, []);
    assert.deepEqual(reads, []);
  });
});
