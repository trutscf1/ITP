import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contentGroupDataSchema } from "@stash/contracts/cms";
import contentInterfaceMiddleware from "./middlewares/content-interface.ts";

// PUB-AC-1.3 Editor roles, the part "the content request is refused" (concept public-content.md
// §16 content-interface, PUB-F-4, PUB-F-5, PUB-E-2; tests PUB-T-65, PUB-T-66). The route
// GET /content/<group> of cms is called as Koa calls it; the Strapi instance is a stub whose
// document service holds German and English versions of the legal pages, each published or a
// draft, and answers `findMany` like Strapi: only the versions of the asked state and language.

const token = "a".repeat(32);

interface Version {
  documentId: string;
  locale: "de" | "en";
  status: "draft" | "published";
  kind: "imprint" | "terms" | "privacy";
  title: string;
  body: string;
  createdBy?: unknown;
}

function strapiWith(versions: Version[]) {
  const asked: Array<Record<string, unknown>> = [];
  const strapi = {
    documents(uid: string) {
      assert.equal(uid, "api::legal-page.legal-page");
      return {
        async findMany(params: { locale: string; status: string }) {
          asked.push(params);
          return versions
            .filter(
              (v) => v.locale === params.locale && v.status === params.status,
            )
            .map(({ documentId, kind, title, body, createdBy }) => ({
              id: 7,
              documentId,
              kind,
              title,
              body,
              createdBy,
            }));
        },
      };
    },
  };
  return { strapi, asked };
}

interface Context {
  method: string;
  path: string;
  status: number;
  body: unknown;
  get(name: string): string;
}

async function request(
  versions: Version[],
  path: string,
  authorization?: string,
  environment: Record<string, string | undefined> = {
    CONTENT_ACCESS_TOKEN: token,
  },
) {
  const { strapi, asked } = strapiWith(versions);
  const ctx: Context = {
    method: "GET",
    path,
    status: 404,
    body: undefined,
    get: (name) =>
      name.toLowerCase() === "authorization" ? (authorization ?? "") : "",
  };
  let passed = false;
  await contentInterfaceMiddleware(
    undefined,
    { strapi },
    environment,
  )(ctx, async () => {
    passed = true;
  });
  return { ctx, asked, passed };
}

const privacy = (
  locale: "de" | "en",
  status: "draft" | "published",
  body: string,
): Version => ({
  documentId: "q8x2l1m0privacy00000000a",
  locale,
  status,
  kind: "privacy",
  title: locale === "de" ? "Datenschutz" : "Privacy policy",
  body,
  createdBy: { email: "eli@example.org" },
});

const notAuthorized = {
  code: "not-authorized",
  message: "The request is not authorized.",
};

describe("PUB-AC-1.3 Editor roles: the content interface of cms", () => {
  it("PUB-AC-1.3 PUB-T-65 PUB-E-2 refuses getGroup(legal) without a token, with a wrong token, and with a wrong scheme", async () => {
    const versions = [privacy("de", "published", "Text A")];
    for (const authorization of [
      undefined,
      `Bearer ${"b".repeat(32)}`,
      `Bearer ${token}x`,
      `Basic ${token}`,
      token,
    ]) {
      const { ctx, asked } = await request(
        versions,
        "/content/legal",
        authorization,
      );
      assert.equal(ctx.status, 401, String(authorization));
      assert.deepEqual(ctx.body, notAuthorized);
      assert.deepEqual(asked, [], "no content is read");
    }
  });

  it("PUB-AC-1.3 PUB-E-2 refuses every request while cms has no valid token of its own", async () => {
    const { ctx, asked } = await request(
      [privacy("de", "published", "Text A")],
      "/content/legal",
      "Bearer ",
      { CONTENT_ACCESS_TOKEN: "" },
    );
    assert.equal(ctx.status, 401);
    assert.deepEqual(ctx.body, notAuthorized);
    assert.deepEqual(asked, []);
  });

  it("PUB-AC-1.3 PUB-T-66 PUB-F-5 returns with the token only the published versions of the legal pages", async () => {
    const { ctx, asked } = await request(
      [
        privacy("de", "published", "Text A"),
        privacy("en", "draft", "Draft text"),
        {
          documentId: "q8x2l1m0imprint00000000b",
          locale: "de",
          status: "draft",
          kind: "imprint",
          title: "Impressum",
          body: "Entwurf",
        },
      ],
      "/content/legal",
      `Bearer ${token}`,
    );
    assert.equal(ctx.status, 200);
    const data = contentGroupDataSchema.parse(ctx.body);
    assert.equal(data.group, "legal");
    assert.equal(
      data.legalPages.length,
      1,
      "an entry without a published version is left out",
    );
    const [page] = data.legalPages;
    assert.equal(page?.kind, "privacy");
    assert.deepEqual(page?.text, {
      de: { title: "Datenschutz", body: "Text A" },
    });
    for (const params of asked) assert.equal(params.status, "published");
    assert.deepEqual(asked.map((params) => params.locale).sort(), ["de", "en"]);
  });

  it("PUB-AC-1.3 PUB-NF-6 names no editor account and keeps the same id for the same page", async () => {
    const versions = [
      privacy("de", "published", "Text A"),
      privacy("en", "published", "Text A in English"),
    ];
    const first = await request(versions, "/content/legal", `Bearer ${token}`);
    const second = await request(versions, "/content/legal", `Bearer ${token}`);
    assert.doesNotMatch(
      JSON.stringify(first.ctx.body),
      /eli@example|createdBy/,
    );
    assert.deepEqual(first.ctx.body, second.ctx.body);
  });

  it("PUB-AC-1.3 answers 404 for a group this slice does not offer yet, and only after the token check", async () => {
    const withToken = await request([], "/content/landing", `Bearer ${token}`);
    assert.equal(withToken.ctx.status, 404);
    const unknown = await request([], "/content/secrets", `Bearer ${token}`);
    assert.equal(unknown.ctx.status, 404);
    const without = await request([], "/content/landing");
    assert.equal(without.ctx.status, 401);
  });

  it("PUB-AC-1.3 hands every other request to the next middleware", async () => {
    const { ctx, passed, asked } = await request([], "/health");
    assert.equal(passed, true);
    assert.equal(ctx.status, 404);
    assert.deepEqual(asked, []);
  });
});
