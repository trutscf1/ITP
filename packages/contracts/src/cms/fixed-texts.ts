import type { ContentLanguage } from "./languages.ts";

/**
 * The fixed texts of the public pages (`gam-ai-knowledge/concepts/public-content.md` §8, "Fixed
 * texts of the public pages"): texts of the web client, not of a content entry. Only the keys
 * the delivered slices use are here; the others follow with their slices.
 */
const texts = {
  "footer.imprint": { de: "Impressum", en: "Imprint" },
  "footer.terms": { de: "AGB", en: "Terms" },
  "footer.privacy": { de: "Datenschutz", en: "Privacy policy" },
} as const satisfies Record<string, Record<ContentLanguage, string>>;

export type FixedTextKey = keyof typeof texts;

export function fixedText(
  key: FixedTextKey,
  language: ContentLanguage,
): string {
  return texts[key][language];
}
