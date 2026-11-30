import {
  type ContentLanguage,
  fixedText,
  type LegalKind,
  legalTemplate,
} from "@stash/contracts/cms";
import type { ContentClient } from "./content-client.ts";
import { type RichBlock, render } from "./rich-text.ts";

/**
 * Module page-resolution (`gam-ai-knowledge/concepts/public-content.md` §16 page-resolution),
 * slice 3a (#182): the legal pages only (rules 1, 3, 8). The other routes, the unavailable page
 * (PUB-E-3), and the meta tags (rule 9) follow with slice 3 (#173) and the stories PUB-US-2 to
 * PUB-US-5.
 */

export interface LegalPageModel {
  title: string;
  blocks: RichBlock[];
  /** The language of the shown text; German under `/en` when no English version is published. */
  contentLanguage: ContentLanguage;
  /** True when German text is shown under `/en` (PUB-U-4). */
  translationNote: boolean;
}

export interface LegalPageResult {
  status: 200;
  /** The language of the address. */
  language: ContentLanguage;
  page: LegalPageModel;
}

/** Rule 1: the version in the asked language, else the German one. */
function pick<T>(
  texts: Partial<Record<ContentLanguage, T>>,
  language: ContentLanguage,
): { text: T; language: ContentLanguage } | undefined {
  const asked = texts[language];
  if (asked !== undefined) return { text: asked, language };
  const german = texts.de;
  return german === undefined ? undefined : { text: german, language: "de" };
}

/**
 * The page of a legal kind in a language: the published version from the group `legal`; while
 * the group is not loaded, the built-in legal text of that language (rule 8, PUB-F-25).
 */
export async function resolveLegalPage(
  kind: LegalKind,
  language: ContentLanguage,
  content: ContentClient,
): Promise<LegalPageResult> {
  const { data } = await content.get("legal");
  const page = data?.legalPages.find((entry) => entry.kind === kind);
  const picked = page === undefined ? undefined : pick(page.text, language);
  if (picked === undefined) {
    return {
      status: 200,
      language,
      page: {
        title: fixedText(`footer.${kind}`, language),
        blocks: render(legalTemplate(kind, language)),
        contentLanguage: language,
        translationNote: false,
      },
    };
  }
  return {
    status: 200,
    language,
    page: {
      title: picked.text.title,
      blocks: render(picked.text.body),
      contentLanguage: picked.language,
      translationNote: picked.language !== language,
    },
  };
}
