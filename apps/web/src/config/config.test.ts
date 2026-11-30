import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadWebConfig, loadWebConfigValue } from "@stash/contracts/web";

// A dummy access token of 32 characters (CONTENT_ACCESS_TOKEN has no default, public-content.md §8).
const token = "t".repeat(32);

describe("M1 configuration of web", () => {
  it("W-1 M1: an environment with only the required token gives every default", () => {
    assert.deepEqual(loadWebConfig({ CONTENT_ACCESS_TOKEN: token }), {
      ok: true,
      config: {
        PORT: 3000,
        APP_VERSION: "0.0.0-dev",
        HEALTH_TIMEOUT_MS: 2000,
        IDENTITY_HEALTH_URL: "http://identity:3001/health",
        STORAGE_HEALTH_URL: "http://storage:3002/health",
        WORKER_HEALTH_URL: "http://worker:3003/health",
        CMS_HEALTH_URL: "http://cms:1337/health",
        OPENAPI_FILE: "../../packages/contracts/dist/openapi.json",
        REGISTRATION_ENABLED: true,
        CAPTCHA_ENABLED: false,
        CAPTCHA_SITE_KEY: "",
        CONTENT_REFRESH_SECONDS: 60,
        CONTENT_TIMEOUT_MS: 2000,
        CONTENT_ACCESS_TOKEN: token,
        CMS_INTERNAL_URL: "http://cms:1337",
      },
    });
  });

  it("W-22 SCF-F-10: reading one variable ignores an invalid value of another", () => {
    assert.deepEqual(
      loadWebConfigValue({ CMS_HEALTH_URL: "ftp://cms" }, "OPENAPI_FILE"),
      { ok: true, value: "../../packages/contracts/dist/openapi.json" },
    );
  });

  it("W-22 SCF-F-10: reading one variable reports its own invalid value", () => {
    assert.deepEqual(
      loadWebConfigValue({ OPENAPI_FILE: "x".repeat(513) }, "OPENAPI_FILE"),
      {
        ok: false,
        problem: {
          name: "OPENAPI_FILE",
          reason: "expected 1 to 512 characters",
        },
      },
    );
  });

  it("IDN-T-51 IDN-AC-1.7 IDN-F-30: REGISTRATION_ENABLED=false closes the registration page", () => {
    assert.deepEqual(
      loadWebConfigValue(
        { REGISTRATION_ENABLED: "false" },
        "REGISTRATION_ENABLED",
      ),
      { ok: true, value: false },
    );
  });

  it("IDN-T-49 IDN-AC-1.5 IDN-F-5: a switch other than true or false is a problem", () => {
    assert.deepEqual(
      loadWebConfigValue({ CAPTCHA_ENABLED: "yes" }, "CAPTCHA_ENABLED"),
      {
        ok: false,
        problem: { name: "CAPTCHA_ENABLED", reason: "expected true or false" },
      },
    );
  });

  it("IDN-T-49 IDN-AC-1.5 IDN-F-5: the bot check switched on needs a site key", () => {
    assert.deepEqual(
      loadWebConfig({ CAPTCHA_ENABLED: "true", CONTENT_ACCESS_TOKEN: token }),
      {
        ok: false,
        problems: [
          {
            name: "CAPTCHA_SITE_KEY",
            reason: "required when CAPTCHA_ENABLED is true",
          },
        ],
      },
    );
  });

  it("IDN-T-49 IDN-AC-1.5 IDN-F-5: the bot check switched on with a site key is valid", () => {
    const result = loadWebConfig({
      CONTENT_ACCESS_TOKEN: token,
      CAPTCHA_ENABLED: "true",
      CAPTCHA_SITE_KEY: "0x4AAAAAAA-site",
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.config.CAPTCHA_ENABLED, true);
      assert.equal(result.config.CAPTCHA_SITE_KEY, "0x4AAAAAAA-site");
    }
  });

  it("PUB-T-151 PUB-F-6 PUB-F-4: example 11 reports the refresh interval and the short token, never a value", () => {
    const shortToken = "s".repeat(31);
    const result = loadWebConfig({
      CONTENT_REFRESH_SECONDS: "61",
      CONTENT_ACCESS_TOKEN: shortToken,
    });
    assert.deepEqual(result, {
      ok: false,
      problems: [
        {
          name: "CONTENT_REFRESH_SECONDS",
          reason: "expected an integer from 1 to 60",
        },
        {
          name: "CONTENT_ACCESS_TOKEN",
          reason: "expected at least 32 characters",
        },
      ],
    });
    assert.doesNotMatch(JSON.stringify(result), /61|sssss/);
    assert.deepEqual(loadWebConfigValue({}, "CONTENT_TIMEOUT_MS"), {
      ok: true,
      value: 2000,
    });
  });

  it("PUB-T-152 PUB-F-6: CONTENT_REFRESH_SECONDS accepts 1 and 60 and refuses 0 and 61", () => {
    for (const [value, ok] of [
      ["1", true],
      ["60", true],
      ["0", false],
      ["61", false],
    ] as const) {
      assert.equal(
        loadWebConfigValue(
          { CONTENT_REFRESH_SECONDS: value },
          "CONTENT_REFRESH_SECONDS",
        ).ok,
        ok,
        value,
      );
    }
  });

  it("PUB-T-153 PUB-E-1: CONTENT_TIMEOUT_MS accepts 100 and 30000 and refuses 99 and 30001", () => {
    for (const [value, ok] of [
      ["100", true],
      ["30000", true],
      ["99", false],
      ["30001", false],
    ] as const) {
      assert.equal(
        loadWebConfigValue({ CONTENT_TIMEOUT_MS: value }, "CONTENT_TIMEOUT_MS")
          .ok,
        ok,
        value,
      );
    }
  });

  it("PUB-T-154 PUB-F-4: CONTENT_ACCESS_TOKEN of 32 characters is accepted; 31, a space, and none stop the unit", () => {
    const read = (value: string | undefined) =>
      loadWebConfigValue(
        { CONTENT_ACCESS_TOKEN: value },
        "CONTENT_ACCESS_TOKEN",
      );
    assert.deepEqual(read(token), { ok: true, value: token });
    assert.deepEqual(read("x".repeat(31)), {
      ok: false,
      problem: {
        name: "CONTENT_ACCESS_TOKEN",
        reason: "expected at least 32 characters",
      },
    });
    assert.deepEqual(read(`${"x".repeat(32)} y`), {
      ok: false,
      problem: { name: "CONTENT_ACCESS_TOKEN", reason: "expected no spaces" },
    });
    assert.deepEqual(read(undefined), {
      ok: false,
      problem: { name: "CONTENT_ACCESS_TOKEN", reason: "required" },
    });
  });

  it("PUB-F-4: CMS_INTERNAL_URL must be an http or https address", () => {
    assert.equal(
      loadWebConfigValue({ CMS_INTERNAL_URL: "ftp://cms" }, "CMS_INTERNAL_URL")
        .ok,
      false,
    );
    assert.deepEqual(
      loadWebConfigValue(
        { CMS_INTERNAL_URL: "http://localhost:1337" },
        "CMS_INTERNAL_URL",
      ),
      { ok: true, value: "http://localhost:1337" },
    );
  });
});
