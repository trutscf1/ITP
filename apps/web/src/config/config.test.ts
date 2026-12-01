import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadWebConfig, loadWebConfigValue } from "@stash/contracts/web";

describe("M1 configuration of web", () => {
  it("W-1 M1: an empty environment gives every default", () => {
    assert.deepEqual(loadWebConfig({}), {
      ok: true,
      config: {
        PORT: 3000,
        APP_VERSION: "0.0.0-dev",
        HEALTH_TIMEOUT_MS: 2000,
        IDENTITY_HEALTH_URL: "http://identity:3001/health",
        OPENAPI_FILE: "../../packages/contracts/dist/openapi.json",
        REGISTRATION_ENABLED: true,
        CAPTCHA_ENABLED: false,
        CAPTCHA_SITE_KEY: "",
        CONTENT_REFRESH_SECONDS: 60,
        CONTENT_DIRECTORY: "content",
      },
    });
  });

  it("W-22 SCF-F-10: reading one variable ignores an invalid value of another", () => {
    assert.deepEqual(
      loadWebConfigValue(
        { IDENTITY_HEALTH_URL: "ftp://identity" },
        "OPENAPI_FILE",
      ),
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
    assert.deepEqual(loadWebConfig({ CAPTCHA_ENABLED: "true" }), {
      ok: false,
      problems: [
        {
          name: "CAPTCHA_SITE_KEY",
          reason: "required when CAPTCHA_ENABLED is true",
        },
      ],
    });
  });

  it("IDN-T-49 IDN-AC-1.5 IDN-F-5: the bot check switched on with a site key is valid", () => {
    const result = loadWebConfig({
      CAPTCHA_ENABLED: "true",
      CAPTCHA_SITE_KEY: "0x4AAAAAAA-site",
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.config.CAPTCHA_ENABLED, true);
      assert.equal(result.config.CAPTCHA_SITE_KEY, "0x4AAAAAAA-site");
    }
  });

  it("PUB-T-151 PUB-F-6: example 11 reports the refresh interval, never its value", () => {
    const result = loadWebConfig({ CONTENT_REFRESH_SECONDS: "61" });
    assert.deepEqual(result, {
      ok: false,
      problems: [
        {
          name: "CONTENT_REFRESH_SECONDS",
          reason: "expected an integer from 1 to 60",
        },
      ],
    });
    assert.doesNotMatch(JSON.stringify(result), /61/);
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

  it("#184: CONTENT_DIRECTORY names the folder of the content files, by default content", () => {
    assert.deepEqual(loadWebConfigValue({}, "CONTENT_DIRECTORY"), {
      ok: true,
      value: "content",
    });
    assert.deepEqual(
      loadWebConfigValue(
        { CONTENT_DIRECTORY: "/srv/content" },
        "CONTENT_DIRECTORY",
      ),
      { ok: true, value: "/srv/content" },
    );
    assert.equal(
      loadWebConfigValue(
        { CONTENT_DIRECTORY: "x".repeat(513) },
        "CONTENT_DIRECTORY",
      ).ok,
      false,
    );
  });
});
