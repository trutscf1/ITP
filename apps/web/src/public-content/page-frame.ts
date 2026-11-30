import {
  type ContentLanguage,
  fixedText,
  legalKinds,
} from "@stash/contracts/cms";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import type { LegalPageResult } from "./page-resolution.ts";
import type { RichBlock, RichInline } from "./rich-text.ts";

/**
 * Module page-frame (`gam-ai-knowledge/concepts/public-content.md` §16 page-frame), slice 3a
 * (#182): the frame of a public page with its footer of links to the three legal pages (rule 2,
 * PUB-F-21) and the document language of the page (rule 4). The language switch, meta tags,
 * notices, images, and the frame of the pages of other features follow with slice 3 (#173) and
 * PUB-US-4/PUB-US-5. Colours and spacing are tokens of the design system (`@stash/ui/tokens.css`).
 */

/** The fixed text of PUB-U-4 above German text under `/en`. */
export const translationNoteText = "This page is not available in English.";

function Inline({ part }: { part: RichInline }): ReactNode {
  switch (part.kind) {
    case "bold":
      return h("strong", null, part.text);
    case "italic":
      return h("em", null, part.text);
    case "link":
      return h(
        "a",
        { href: part.address, className: "text-accent underline" },
        part.text,
      );
    default:
      return part.text;
  }
}

function inlineList(parts: RichInline[]): ReactNode[] {
  return parts.map((part, index) => h(Inline, { key: index, part }));
}

const headingClass: Record<number, string> = {
  2: "mt-roomy text-lg font-semibold",
  3: "mt-base text-base font-semibold",
  4: "mt-base text-base font-medium",
};

/** The blocks of rich text as elements; every text is a React text node, never markup. */
export function RichText({ blocks }: { blocks: RichBlock[] }): ReactElement {
  return h(
    "div",
    { className: "flex flex-col gap-base leading-relaxed" },
    blocks.map((block, index) => {
      switch (block.kind) {
        case "heading": {
          const level = block.level ?? 2;
          return h(
            `h${level}`,
            { key: index, className: headingClass[level] },
            inlineList(block.inlines),
          );
        }
        case "unordered-list":
        case "ordered-list":
          return h(
            block.kind === "ordered-list" ? "ol" : "ul",
            {
              key: index,
              className: `${block.kind === "ordered-list" ? "list-decimal" : "list-disc"} pl-roomy`,
            },
            block.items.map((item, itemIndex) =>
              h("li", { key: itemIndex }, inlineList(item)),
            ),
          );
        default:
          return h("p", { key: index }, inlineList(block.inlines));
      }
    }),
  );
}

/** A legal page: the note of PUB-U-4 when needed, then the title and the text. */
export function LegalPageView({ page }: LegalPageResult): ReactElement {
  return h(
    "div",
    { className: "flex flex-col gap-roomy" },
    page.translationNote
      ? h(
          "p",
          {
            lang: "en",
            className:
              "rounded-md border border-border bg-surface px-base py-snug",
          },
          translationNoteText,
        )
      : null,
    h(
      "article",
      { lang: page.contentLanguage, className: "flex flex-col gap-base" },
      h("h1", { className: "text-xl font-semibold" }, page.title),
      h(RichText, { blocks: page.blocks }),
    ),
  );
}

/** The footer of every public page: the links to imprint, terms, and privacy policy (PUB-F-21). */
export function Footer({
  language,
}: {
  language: ContentLanguage;
}): ReactElement {
  return h(
    "footer",
    { className: "mt-auto border-t border-border bg-surface" },
    h(
      "nav",
      { className: "mx-auto w-full max-w-5xl px-base py-roomy" },
      h(
        "ul",
        { className: "flex flex-wrap gap-x-roomy gap-y-snug" },
        legalKinds.map((kind) =>
          h(
            "li",
            { key: kind },
            h(
              "a",
              {
                href: `/${language}/legal/${kind}`,
                className: "text-accent underline",
              },
              fixedText(`footer.${kind}`, language),
            ),
          ),
        ),
      ),
    ),
  );
}

/** The frame of a public page: the content in one column, then the footer; marked with its language. */
export function PageFrame({
  language,
  children,
}: {
  language: ContentLanguage;
  children?: ReactNode;
}): ReactElement {
  return h(
    "div",
    { lang: language, className: "flex flex-1 flex-col" },
    h(
      "div",
      { className: "mx-auto w-full max-w-3xl px-base py-loose" },
      children,
    ),
    h(Footer, { language }),
  );
}
