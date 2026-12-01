import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentClient } from "./instance.ts";

// The content client of the running unit is built from the configuration of web (module
// web-config, concept public-content.md §8 and §16; SCF-E-1).

describe("web-config: the content client of the running unit", () => {
  it("PUB-F-6: an invalid CONTENT_REFRESH_SECONDS stops the read and names the variable, never the value", () => {
    assert.throws(
      () => contentClient({ CONTENT_REFRESH_SECONDS: "6100" }),
      (error: Error) =>
        /CONTENT_REFRESH_SECONDS: expected an integer from 1 to 60/.test(
          error.message,
        ) && !error.message.includes("6100"),
    );
  });

  it("PUB-F-6: a valid configuration gives one client that every caller shares", () => {
    const environment = {};
    assert.equal(contentClient(environment), contentClient(environment));
  });
});
