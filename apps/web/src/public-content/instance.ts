import {
  loadWebConfigValue,
  type WebConfig,
  type WebConfigValueResult,
} from "@stash/contracts/web";
import { type ContentClient, createContentClient } from "./content-client.ts";
import { httpContentSource } from "./content-source.ts";

/**
 * The one content client of the running `web` unit, built from its configuration (module
 * web-config, `gam-ai-knowledge/concepts/public-content.md` §8). It lives on `globalThis`, so
 * every route of the server shares the held content and its refresh time (PUB-F-6).
 */

const key = Symbol.for("stash.web.content-client");
type Holder = { [key]?: ContentClient };

function value<K extends keyof WebConfig>(
  environment: Readonly<Record<string, string | undefined>>,
  name: K,
): WebConfig[K] {
  const result: WebConfigValueResult<K> = loadWebConfigValue(environment, name);
  if (!result.ok) {
    // SCF-E-1: the variable and the reason, never the value.
    throw new Error(
      `Invalid configuration for unit "web": ${result.problem.name}: ${result.problem.reason}`,
    );
  }
  return result.value;
}

export function contentClient(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): ContentClient {
  const holder = globalThis as Holder;
  holder[key] ??= createContentClient({
    source: httpContentSource({
      cmsUrl: value(environment, "CMS_INTERNAL_URL"),
      token: value(environment, "CONTENT_ACCESS_TOKEN"),
      timeoutMs: value(environment, "CONTENT_TIMEOUT_MS"),
    }),
    refreshSeconds: value(environment, "CONTENT_REFRESH_SECONDS"),
  });
  return holder[key];
}
