import { parseAccessToken } from "../cms/access-token.ts";

/** The configuration of the unit `web` (M1 of `gam-ai-knowledge/concepts/scaffolding.track-web.md`). */
export interface WebConfig {
  PORT: number;
  APP_VERSION: string;
  HEALTH_TIMEOUT_MS: number;
  IDENTITY_HEALTH_URL: string;
  STORAGE_HEALTH_URL: string;
  WORKER_HEALTH_URL: string;
  CMS_HEALTH_URL: string;
  OPENAPI_FILE: string;
  /** `/register` shows the form only while true (IDN-F-30, `concepts/identity.md` §8). */
  REGISTRATION_ENABLED: boolean;
  /** `/register` loads the bot-check widget only while true (IDN-F-5). */
  CAPTCHA_ENABLED: boolean;
  /** The public site key of the bot-check widget; required while `CAPTCHA_ENABLED` is true. */
  CAPTCHA_SITE_KEY: string;
  /** Seconds between two reads of one content group from `cms` (PUB-F-6, `concepts/public-content.md` §8). */
  CONTENT_REFRESH_SECONDS: number;
  /** Time a read of the content interface may take before it counts as failed (PUB-E-1). */
  CONTENT_TIMEOUT_MS: number;
  /** The secret token of `web` for the content interface of `cms` (PUB-F-4); never printed. */
  CONTENT_ACCESS_TOKEN: string;
  /** The internal address of `cms` at which `web` reads the content interface. */
  CMS_INTERNAL_URL: string;
}

/** One invalid variable; it names the variable and the reason, never the value (SCF-NF-4). */
export interface ConfigProblem {
  name: keyof WebConfig;
  reason: string;
}

export type WebConfigResult =
  | { ok: true; config: WebConfig }
  | { ok: false; problems: ConfigProblem[] };

type Parse<T> = (value: string) => T | undefined;

interface Rule<T> {
  fallback: T;
  parse: Parse<T>;
  reason: string;
  /** Set for a variable without a default: a missing or empty value is a problem with this reason. */
  read?: (
    value: string | undefined,
  ) => { ok: true; value: T } | { ok: false; reason: string };
}

function integer(min: number, max: number): Parse<number> {
  return (value) => {
    if (!/^\d+$/.test(value)) return undefined;
    const number = Number(value);
    return number >= min && number <= max ? number : undefined;
  };
}

function text(min: number, max: number): Parse<string> {
  return (value) =>
    value.length >= min && value.length <= max ? value : undefined;
}

const flag: Parse<boolean> = (value) =>
  value === "true" ? true : value === "false" ? false : undefined;

function boolean(fallback: boolean): Rule<boolean> {
  return { fallback, parse: flag, reason: "expected true or false" };
}

const httpUrl: Parse<string> = (value) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:" ? value : undefined;
  } catch {
    return undefined;
  }
};

function url(fallback: string): Rule<string> {
  return { fallback, parse: httpUrl, reason: "expected an http or https URL" };
}

const rules: { [K in keyof WebConfig]: Rule<WebConfig[K]> } = {
  PORT: {
    fallback: 3000,
    parse: integer(1, 65535),
    reason: "expected an integer between 1 and 65535",
  },
  APP_VERSION: {
    fallback: "0.0.0-dev",
    parse: text(1, 64),
    reason: "expected 1 to 64 characters",
  },
  HEALTH_TIMEOUT_MS: {
    fallback: 2000,
    parse: integer(1, 60000),
    reason: "expected an integer between 1 and 60000",
  },
  IDENTITY_HEALTH_URL: url("http://identity:3001/health"),
  STORAGE_HEALTH_URL: url("http://storage:3002/health"),
  WORKER_HEALTH_URL: url("http://worker:3003/health"),
  CMS_HEALTH_URL: url("http://cms:1337/health"),
  OPENAPI_FILE: {
    fallback: "../../packages/contracts/dist/openapi.json",
    parse: text(1, 512),
    reason: "expected 1 to 512 characters",
  },
  REGISTRATION_ENABLED: boolean(true),
  CAPTCHA_ENABLED: boolean(false),
  CAPTCHA_SITE_KEY: {
    fallback: "",
    parse: text(1, 512),
    reason: "expected 1 to 512 characters",
  },
  // The values of the public content (`concepts/public-content.md` §8, module web-config of §16).
  CONTENT_REFRESH_SECONDS: {
    fallback: 60,
    parse: integer(1, 60),
    reason: "expected an integer from 1 to 60",
  },
  CONTENT_TIMEOUT_MS: {
    fallback: 2000,
    parse: integer(100, 30000),
    reason: "expected an integer from 100 to 30000",
  },
  CONTENT_ACCESS_TOKEN: {
    fallback: "",
    parse: (value) => {
      const result = parseAccessToken(value);
      return result.ok ? result.value : undefined;
    },
    reason: "expected at least 32 characters",
    read: parseAccessToken,
  },
  CMS_INTERNAL_URL: url("http://cms:1337"),
};

export type WebConfigValueResult<K extends keyof WebConfig> =
  | { ok: true; value: WebConfig[K] }
  | { ok: false; problem: ConfigProblem };

/**
 * Reads one variable of `web` and checks only that one, so a handler that needs a single value
 * is not broken by an invalid other one; the whole check is made at startup (M7, SCF-F-11).
 */
export function loadWebConfigValue<K extends keyof WebConfig>(
  environment: Readonly<Record<string, string | undefined>>,
  name: K,
): WebConfigValueResult<K> {
  const rule: Rule<WebConfig[K]> = rules[name];
  const value = environment[name];
  if (rule.read !== undefined) {
    const read = rule.read(value);
    return read.ok
      ? { ok: true, value: read.value }
      : { ok: false, problem: { name, reason: read.reason } };
  }
  if (value === undefined || value === "")
    return { ok: true, value: rule.fallback };
  const parsed = rule.parse(value);
  return parsed === undefined
    ? { ok: false, problem: { name, reason: rule.reason } }
    : { ok: true, value: parsed };
}

/**
 * The bot-check widget cannot be drawn without its site key (`concepts/identity.md` §8): the one
 * rule that spans two variables, shared by the whole check and by the registration page.
 */
export function siteKeyProblem(
  captchaEnabled: boolean,
  siteKey: string,
): ConfigProblem | null {
  return captchaEnabled && siteKey === ""
    ? {
        name: "CAPTCHA_SITE_KEY",
        reason: "required when CAPTCHA_ENABLED is true",
      }
    : null;
}

/**
 * Reads the configuration of `web` from the environment (SCF-F-11, SCF-F-17). A variable that
 * is missing or empty takes its default. Local stand-in for the configuration helper of the
 * contracts core, with the same signature; it is replaced when that helper is merged.
 */
export function loadWebConfig(
  environment: Readonly<Record<string, string | undefined>>,
): WebConfigResult {
  const config: Partial<Record<keyof WebConfig, unknown>> = {};
  const problems: ConfigProblem[] = [];
  for (const name of Object.keys(rules) as (keyof WebConfig)[]) {
    const result = loadWebConfigValue(environment, name);
    if (result.ok) config[name] = result.value;
    else problems.push(result.problem);
  }
  const siteKey = siteKeyProblem(
    config.CAPTCHA_ENABLED === true,
    typeof config.CAPTCHA_SITE_KEY === "string" ? config.CAPTCHA_SITE_KEY : "",
  );
  if (siteKey !== null) problems.push(siteKey);
  return problems.length > 0
    ? { ok: false, problems }
    : { ok: true, config: config as WebConfig };
}
