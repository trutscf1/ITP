import type { ContentGroup } from "./languages.ts";

/**
 * The access token of the unit `web` for the content interface of `cms`
 * (`gam-ai-knowledge/concepts/public-content.md` §8 `CONTENT_ACCESS_TOKEN`, §16 `web-config` rule 3).
 * Both units check it with this one rule, so its range is the same in both (PUB-F-4).
 */

export const accessTokenMinimumLength = 32;

export type AccessTokenResult =
  | { ok: true; value: string }
  | { ok: false; reason: string };

/** Checks a value of `CONTENT_ACCESS_TOKEN`; the reason never holds the value (SCF-NF-4). */
export function parseAccessToken(value: string | undefined): AccessTokenResult {
  if (value === undefined || value === "")
    return { ok: false, reason: "required" };
  if (value.length < accessTokenMinimumLength)
    return {
      ok: false,
      reason: `expected at least ${accessTokenMinimumLength} characters`,
    };
  if (/\s/.test(value)) return { ok: false, reason: "expected no spaces" };
  return { ok: true, value };
}

/**
 * The address of a content group on the content interface of `cms` (`getGroup`, §16). The token
 * travels in the header `Authorization` as `Bearer <token>`.
 */
export function contentGroupPath(group: ContentGroup): string {
  return `/content/${group}`;
}

export const contentPathPrefix = "/content/";
