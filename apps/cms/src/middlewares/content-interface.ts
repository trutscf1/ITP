import { errorReplies } from "@stash/contracts";
import { contentPathPrefix, parseAccessToken } from "@stash/contracts/cms";
import {
  bearerToken,
  legalGroup,
  type PublishedReader,
  tokenMatches,
} from "../content-interface/index.ts";

// The route GET /content/<group> of cms (module content-interface, concept public-content.md §16,
// PUB-F-4, PUB-F-5, PUB-E-2): the published content of one group for the unit web. A request
// without the access token of web, or with another one, gets 401 not-authorized and no content.
interface Context {
  method: string;
  path: string;
  status: number;
  body: unknown;
  get(name: string): string;
}

interface LegalDocument {
  documentId: string;
  kind: "imprint" | "terms" | "privacy";
  title: string;
  body: string;
}

interface StrapiLike {
  documents(uid: "api::legal-page.legal-page"): {
    findMany(params: {
      locale: string;
      status: "published";
    }): Promise<LegalDocument[]>;
  };
}

function readerOf(strapi: StrapiLike): PublishedReader {
  return {
    async legalPages(language) {
      const documents = await strapi
        .documents("api::legal-page.legal-page")
        .findMany({ locale: language, status: "published" });
      return documents.map(({ documentId, kind, title, body }) => ({
        documentId,
        kind,
        title,
        body,
      }));
    },
  };
}

function reply(ctx: Context, code: "not-authorized" | "not-found"): void {
  const { status, body } = errorReplies[code];
  ctx.status = status;
  ctx.body = body;
}

export default (
  _config: unknown,
  { strapi }: { strapi: StrapiLike },
  environment: Readonly<Record<string, string | undefined>> = process.env,
) => {
  // An invalid token of cms stops the unit at the start (main.ts); here it refuses everything.
  const configured = parseAccessToken(environment.CONTENT_ACCESS_TOKEN);
  const expected = configured.ok ? configured.value : undefined;
  const reader = readerOf(strapi);
  return async (ctx: Context, next: () => Promise<void>) => {
    if (
      !ctx.path.startsWith(contentPathPrefix) ||
      (ctx.method !== "GET" && ctx.method !== "HEAD")
    ) {
      return next();
    }
    if (!tokenMatches(bearerToken(ctx.get("authorization")), expected)) {
      return reply(ctx, "not-authorized");
    }
    if (ctx.path.slice(contentPathPrefix.length) !== "legal") {
      return reply(ctx, "not-found");
    }
    ctx.status = 200;
    ctx.body = await legalGroup(reader);
  };
};
