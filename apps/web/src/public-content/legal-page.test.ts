import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  type ContentGroupData,
  contentLanguages,
  legalKinds,
  legalTemplate,
} from "@stash/contracts/cms";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createContentClient } from "./content-client.ts";
import { fileContentSource } from "./content-source.ts";
import { LegalPageView, PageFrame } from "./page-frame.ts";
import { resolveLegalPage } from "./page-resolution.ts";
import { legalData } from "./test-data.ts";

// Modules page-resolution (legal pages) and page-frame (frame and footer) of concept
// public-content.md §16; acceptance criteria PUB-AC-1.4 (Cached delivery, test PUB-T-4) and the
// footer part of PUB-AC-4.1 (Footer links, PUB-T-138). The content source is a stub with
// scripted answers and the clock is injected (§16, design for testability).

const at = (time: string) => Date.parse(`2026-12-01T${time}Z`);

function render(element: Parameters<typeof renderToStaticMarkup>[0]): string {
  return renderToStaticMarkup(element);
}

describe("PUB-AC-1.4 Cached delivery: a changed content file shows within 60 s", () => {
  it("PUB-AC-1.4 PUB-T-4 PUB-F-5 PUB-F-6: text B saved at 10:00:00 over A shows A or B at 10:00:20 and B at 10:01:00", async () => {
    const answers = { current: legalData("Text A") as ContentGroupData };
    const clock = { now: at("09:59:30") };
    const client = createContentClient({
      source: async () => answers.current,
      refreshSeconds: 60,
      clock: () => clock.now,
    });
    // The visitor before the change loads text A.
    assert.match(
      render(
        createElement(
          LegalPageView,
          await resolveLegalPage("privacy", "de", client),
        ),
      ),
      /Text A/,
    );
    // 10:00:00: the operator saves text B in the content file.
    answers.current = legalData("Text B");
    clock.now = at("10:00:20");
    const early = render(
      createElement(
        LegalPageView,
        await resolveLegalPage("privacy", "de", client),
      ),
    );
    assert.match(early, /Text A|Text B/);
    clock.now = at("10:01:00");
    const late = render(
      createElement(
        LegalPageView,
        await resolveLegalPage("privacy", "de", client),
      ),
    );
    assert.match(late, /Text B/);
    assert.doesNotMatch(late, /Text A/);
  });
});

describe("page-resolution: the legal pages", () => {
  const client = (data: ContentGroupData) =>
    createContentClient({ source: async () => data, refreshSeconds: 60 });

  it("PUB-T-132 PUB-F-24: the loaded legal group gives the published text of the page as rich text", async () => {
    const result = await resolveLegalPage(
      "privacy",
      "de",
      client(legalData("## Verantwortlicher\n\nEin **wichtiger** Satz.")),
    );
    assert.equal(result.status, 200);
    assert.equal(result.language, "de");
    assert.equal(result.page.title, "Datenschutz");
    assert.equal(result.page.contentLanguage, "de");
    assert.equal(result.page.translationNote, false);
    assert.deepEqual(
      result.page.blocks.map((block) => block.kind),
      ["heading", "paragraph"],
    );
  });

  it("PUB-T-134 PUB-F-29: a page without an English version shows the German one under /en with the note", async () => {
    const result = await resolveLegalPage(
      "privacy",
      "en",
      client(legalData("Nur Deutsch")),
    );
    assert.equal(result.language, "en");
    assert.equal(result.page.contentLanguage, "de");
    assert.equal(result.page.translationNote, true);
    const html = render(createElement(LegalPageView, result));
    assert.match(html, /This page is not available in English\./);
    assert.match(html, /<article lang="de"/);
  });

  it("PUB-T-133 PUB-F-25: without the legal group the page shows the built-in legal text", async () => {
    const down = createContentClient({
      source: async () => {
        throw new Error("files unreadable");
      },
      refreshSeconds: 60,
    });
    for (const kind of legalKinds) {
      const result = await resolveLegalPage(kind, "en", down);
      assert.equal(result.status, 200);
      assert.equal(result.page.contentLanguage, "en");
      const html = render(createElement(LegalPageView, result));
      assert.match(html, /This page is a template\./);
      assert.ok(
        legalTemplate(kind, "en").startsWith("This page is a template."),
      );
    }
  });

  it("PUB-F-36 PUB-C-3: the text of a legal page is drawn as text, never as markup", async () => {
    const result = await resolveLegalPage(
      "privacy",
      "de",
      client(
        legalData(
          "<script>alert(1)</script> [x](javascript:alert(1)) [Start](/de)",
        ),
      ),
    );
    const html = render(createElement(LegalPageView, result));
    assert.doesNotMatch(html, /<script>/);
    assert.doesNotMatch(html, /href="javascript:/);
    assert.match(html, /<a [^>]*href="\/de"[^>]*>Start<\/a>/);
  });
});

describe("#184 The shipped content files of the legal pages", () => {
  const directory = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
    "content",
  );

  it("PUB-F-24: apps/web/content holds every legal page in every language, with a title and a text in the rich text markup", async () => {
    const data = await fileContentSource({ directory })("legal");
    assert.deepEqual(
      data.legalPages.map((page) => page.kind),
      [...legalKinds],
    );
    for (const page of data.legalPages) {
      for (const language of contentLanguages) {
        const text = page.text[language];
        assert.ok(text, `${page.kind} ${language} is missing`);
        assert.ok(text.title.length > 0);
        assert.ok(text.body.length > 0 && text.body.length <= 50000);
        // Rich text knows headings of level 2 to 4 only; the title is the one level-1 heading.
        assert.doesNotMatch(text.body, /^# /m);
      }
    }
  });

  it("PUB-F-21: the page of a shipped file shows its title and the template notice", async () => {
    const client = createContentClient({
      source: fileContentSource({ directory }),
      refreshSeconds: 60,
    });
    const html = render(
      createElement(
        LegalPageView,
        await resolveLegalPage("imprint", "en", client),
      ),
    );
    assert.match(html, /<h1[^>]*>Imprint<\/h1>/);
    assert.match(html, /This page is a template\./);
  });
});

describe("PUB-AC-4.1 Footer links: the frame of the public pages", () => {
  const footerLinks = (html: string) =>
    [...html.matchAll(/<footer[\s\S]*<\/footer>/g)]
      .flatMap(([footer]) => [
        ...footer.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g),
      ])
      .map((match) => [match[1], match[2]]);

  it("PUB-AC-4.1 PUB-T-138 PUB-F-21: a page under /de has a footer with the German links to the three legal pages", () => {
    const html = render(createElement(PageFrame, { language: "de" }, "Inhalt"));
    assert.deepEqual(footerLinks(html), [
      ["/de/legal/imprint", "Impressum"],
      ["/de/legal/terms", "AGB"],
      ["/de/legal/privacy", "Datenschutz"],
    ]);
  });

  it("PUB-AC-4.1 PUB-T-138 PUB-F-21: a page under /en has a footer with the English links to the three legal pages", () => {
    const html = render(
      createElement(PageFrame, { language: "en" }, "Content"),
    );
    assert.deepEqual(footerLinks(html), [
      ["/en/legal/imprint", "Imprint"],
      ["/en/legal/terms", "Terms"],
      ["/en/legal/privacy", "Privacy policy"],
    ]);
  });

  it("PUB-AC-4.1 PUB-F-21 PUB-NF-1: each legal page is drawn in the frame with one level-1 heading and the footer", async () => {
    const data = legalData("Text");
    data.legalPages = legalKinds.map((kind, index) => ({
      id: `0b6a8e7c-2f4d-5a1b-9c3e-1d2f3a4b5c6${index}`,
      kind,
      text: {
        de: { title: `Titel ${kind}`, body: "Text" },
        en: { title: `Title ${kind}`, body: "Text" },
      },
    }));
    const loaded = createContentClient({
      source: async () => data,
      refreshSeconds: 60,
    });
    for (const language of ["de", "en"] as const) {
      for (const kind of legalKinds) {
        const result = await resolveLegalPage(kind, language, loaded);
        const html = render(
          createElement(
            PageFrame,
            { language },
            createElement(LegalPageView, result),
          ),
        );
        assert.equal(html.match(/<h1[ >]/g)?.length, 1, `${language} ${kind}`);
        assert.match(
          html,
          new RegExp(
            `<h1[^>]*>${language === "de" ? "Titel" : "Title"} ${kind}</h1>`,
          ),
        );
        assert.equal(footerLinks(html).length, 3);
        assert.match(html, /<footer[^>]*>[\s\S]*<nav/);
        assert.match(html, new RegExp(`<div lang="${language}"`));
      }
    }
  });
});
