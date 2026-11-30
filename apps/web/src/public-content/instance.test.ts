import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentClient } from "./instance.ts";

// The content client of the running unit is built from the configuration of web (module
// web-config, concept public-content.md §8 and §16; SCF-E-1).

describe("web-config: the content client of the running unit", () => {
  it("PUB-F-4: a short CONTENT_ACCESS_TOKEN stops the read and names the variable, never the value", () => {
    const secret = "short-secret-value";
    assert.throws(
      () => contentClient({ CONTENT_ACCESS_TOKEN: secret }),
      (error: Error) =>
        /CONTENT_ACCESS_TOKEN: expected at least 32 characters/.test(
          error.message,
        ) && !error.message.includes(secret),
    );
  });

  it("PUB-F-6: a valid configuration gives one client that every caller shares", () => {
    const environment = { CONTENT_ACCESS_TOKEN: "k".repeat(32) };
    assert.equal(contentClient(environment), contentClient(environment));
  });
});
