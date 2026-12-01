import {
  type ContentGroup,
  type ContentGroupData,
  contentGroupDataSchema,
  contentGroupPath,
} from "@stash/contracts/cms";

/**
 * The request of `content-client` to the content interface of `cms` (`gam-ai-knowledge/concepts/
 * public-content.md` §16 content-client rule 2, content-interface rule 5): `GET /content/<group>`
 * at `CMS_INTERNAL_URL` with the access token of `web`, within `CONTENT_TIMEOUT_MS`. Every
 * failure — refused, an error status, a timeout, an answer of another shape — is thrown; the
 * token never appears in an error.
 */

export type ContentSource = (group: ContentGroup) => Promise<ContentGroupData>;

type Fetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface HttpContentSourceOptions {
  cmsUrl: string;
  token: string;
  timeoutMs: number;
  fetch?: Fetch;
}

export function httpContentSource({
  cmsUrl,
  token,
  timeoutMs,
  fetch = globalThis.fetch,
}: HttpContentSourceOptions): ContentSource {
  let base = cmsUrl;
  while (base.endsWith("/")) base = base.slice(0, -1);
  return async (group) => {
    // The base is the configured CMS address and the path comes from the closed ContentGroup type,
    // so no request input reaches the URL (nextjs-ssrf-fetch).
    // nosemgrep: nextjs-ssrf-fetch
    const response = await fetch(`${base}${contentGroupPath(group)}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(
        `content interface answered ${response.status} for ${group}`,
      );
    }
    const data = contentGroupDataSchema.parse(await response.json());
    if (data.group !== group) {
      throw new Error(`content interface answered another group for ${group}`);
    }
    return data;
  };
}
