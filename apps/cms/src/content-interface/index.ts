import { createHash, timingSafeEqual } from "node:crypto";
import {
  type ContentGroupData,
  type ContentLanguage,
  contentLanguages,
  type LegalKind,
} from "@stash/contracts/cms";

/**
 * Module content-interface (`gam-ai-knowledge/concepts/public-content.md` §16, PUB-F-4, PUB-F-5,
 * PUB-NF-6, PUB-E-2): the read interface of `cms` for the unit `web`. Only a request with the
 * access token of `web` is answered, and only published language versions leave the unit.
 * Slice 3a (#182) offers the group `legal`; the other groups follow with their slices.
 */

/** One published language version of a legal page as the content store hands it out. */
export interface PublishedLegalVersion {
  documentId: string;
  kind: LegalKind;
  title: string;
  body: string;
}

/** What the interface reads from the content store: only versions in the state published. */
export interface PublishedReader {
  legalPages(language: ContentLanguage): Promise<PublishedLegalVersion[]>;
}

/** The token of a header `Authorization: Bearer <token>`, or undefined for any other header. */
export function bearerToken(header: string | undefined): string | undefined {
  const match = /^Bearer (\S+)$/.exec(header ?? "");
  return match?.[1];
}

/**
 * True only when `given` equals `expected`; compares digests of equal length in constant time,
 * so the time of the answer does not tell how much of a token was right (PUB-E-2).
 */
export function tokenMatches(
  given: string | undefined,
  expected: string | undefined,
): boolean {
  if (given === undefined || expected === undefined || expected === "")
    return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * The id of an entry on the interface: a UUID (§8, "Every record has a surrogate id") derived from
 * the document id of Strapi, which is no UUID. The same document always gets the same id.
 */
export function contentId(documentId: string): string {
  const hex = createHash("sha1")
    .update(`stash-cms-document:${documentId}`)
    .digest("hex");
  const variant = (
    (Number.parseInt(hex.slice(16, 17), 16) & 0x3) |
    0x8
  ).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

function emptyGroup(group: ContentGroupData["group"]): ContentGroupData {
  return {
    group,
    landingSections: [],
    images: [],
    helpCategories: [],
    helpArticles: [],
    changelogEntries: [],
    legalPages: [],
  };
}

/**
 * The published legal pages, one record per page with a text per published language; a page
 * without any published version is left out (rule 2). Nothing names an author (rule 3).
 */
export async function legalGroup(
  reader: PublishedReader,
): Promise<ContentGroupData> {
  const pages = new Map<string, ContentGroupData["legalPages"][number]>();
  for (const language of contentLanguages) {
    for (const version of await reader.legalPages(language)) {
      const page = pages.get(version.documentId) ?? {
        id: contentId(version.documentId),
        kind: version.kind,
        text: {},
      };
      page.text[language] = { title: version.title, body: version.body };
      pages.set(version.documentId, page);
    }
  }
  return { ...emptyGroup("legal"), legalPages: [...pages.values()] };
}
