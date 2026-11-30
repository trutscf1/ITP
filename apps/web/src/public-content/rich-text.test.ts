import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type RichBlock, render } from "./rich-text.ts";

// Module rich-text (concept public-content.md §8 "Rich text markup", §16 rich-text, PUB-F-36,
// PUB-C-3; tests PUB-T-105 to PUB-T-112).

const paragraph = (text: string): RichBlock => ({
  kind: "paragraph",
  inlines: [{ kind: "text", text }],
  items: [],
});

describe("rich-text: the rich text markup to a safe structure", () => {
  it("PUB-T-105 PUB-F-36 PUB-C-3: ## is a heading of level 2, # with a space is a paragraph", () => {
    assert.deepEqual(render("## Ordner teilen\n\n# Titel"), [
      {
        kind: "heading",
        level: 2,
        inlines: [{ kind: "text", text: "Ordner teilen" }],
        items: [],
      },
      paragraph("# Titel"),
    ]);
  });

  it("PUB-T-105 PUB-F-36: ### and #### are headings of level 3 and 4", () => {
    assert.deepEqual(
      render("### Drei\n#### Vier").map((block) => [block.kind, block.level]),
      [
        ["heading", 3],
        ["heading", 4],
      ],
    );
  });

  it("PUB-T-106 PUB-F-36: **x** is bold and *x* is italic", () => {
    assert.deepEqual(render("Ein **wichtiger** und *leiser* Hinweis"), [
      {
        kind: "paragraph",
        inlines: [
          { kind: "text", text: "Ein " },
          { kind: "bold", text: "wichtiger" },
          { kind: "text", text: " und " },
          { kind: "italic", text: "leiser" },
          { kind: "text", text: " Hinweis" },
        ],
        items: [],
      },
    ]);
  });

  it("PUB-T-107 PUB-F-36 PUB-C-3: a raw markup element stays plain text", () => {
    assert.deepEqual(render("<b>x</b>"), [paragraph("<b>x</b>")]);
  });

  it("PUB-T-108 PUB-F-36: [text](/path), https and mailto addresses are links", () => {
    assert.deepEqual(render("[Start](/de/help)")[0]?.inlines, [
      { kind: "link", text: "Start", address: "/de/help" },
    ]);
    for (const address of [
      "https://example.org/a",
      "http://x.y",
      "mailto:a@b.c",
    ]) {
      assert.deepEqual(render(`[x](${address})`)[0]?.inlines, [
        { kind: "link", text: "x", address },
      ]);
    }
  });

  it("PUB-T-109 PUB-F-36 PUB-C-3: a link with the scheme javascript stays plain text", () => {
    assert.deepEqual(render("[Hilfe](javascript:alert(1))"), [
      paragraph("[Hilfe](javascript:alert(1))"),
    ]);
  });

  it("PUB-T-109 PUB-C-3: a link with an empty text or a space in the address stays plain text", () => {
    assert.deepEqual(render("[](/de)"), [paragraph("[](/de)")]);
    assert.deepEqual(render("[a](/de x)"), [paragraph("[a](/de x)")]);
  });

  it("PUB-T-110 PUB-F-36 PUB-C-3: an image stays plain text", () => {
    const [block] = render("![Bild](/media/1)");
    assert.equal(block?.kind, "paragraph");
    assert.ok(block?.inlines.every((inline) => inline.kind === "text"));
    assert.equal(
      block?.inlines.map((inline) => inline.text).join(""),
      "![Bild](/media/1)",
    );
  });

  it("PUB-T-111 PUB-F-36: hyphen lines are an unordered list, numbered lines an ordered list", () => {
    assert.deepEqual(render("- a\n- b\n\n1. a\n2. b"), [
      {
        kind: "unordered-list",
        inlines: [],
        items: [[{ kind: "text", text: "a" }], [{ kind: "text", text: "b" }]],
      },
      {
        kind: "ordered-list",
        inlines: [],
        items: [[{ kind: "text", text: "a" }], [{ kind: "text", text: "b" }]],
      },
    ]);
  });

  it("PUB-T-112 PUB-F-36: unclosed marks and ##### stay plain text", () => {
    assert.deepEqual(render("**offen"), [paragraph("**offen")]);
    assert.deepEqual(render("##### zu tief"), [paragraph("##### zu tief")]);
  });

  it("PUB-F-36: lines of one paragraph are joined and a blank line ends it", () => {
    assert.deepEqual(render("eins\nzwei\n\ndrei"), [
      paragraph("eins zwei"),
      paragraph("drei"),
    ]);
  });
});
