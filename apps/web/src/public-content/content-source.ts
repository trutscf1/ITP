import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  type ContentGroup,
  type ContentGroupData,
  type ContentLanguage,
  contentLanguages,
  type LegalKind,
  legalKinds,
} from "@stash/contracts/cms";

/**
 * The source of the public content that `content-client` reads (#184: the content management
 * system was removed, the content now lives as Markdown files in the repository). A legal page
 * is the file `<directory>/legal/<language>/<kind>.md`: its first line is the title as a level-1
 * heading (`# Imprint`), the rest is its text in the rich text markup of `rich-text.ts`. A
 * language without a file is not published, so the German text shows under `/en` (PUB-U-4); a
 * kind without any file falls back to the built-in legal text (PUB-F-25). Every other failure —
 * a file that cannot be read, a file without its title line — is thrown, so the read counts as
 * failed. The groups other than `legal` have no files yet and are empty.
 */

export type ContentSource = (group: ContentGroup) => Promise<ContentGroupData>;

type ReadText = (path: string) => Promise<string>;

export interface FileContentSourceOptions {
  /** The folder that holds `legal/<language>/<kind>.md`. */
  directory: string;
  /** The file system seam (design for testability); reads one file as UTF-8 text. */
  readText?: ReadText;
}

/** Stable identifiers of the three legal pages; the shared shape needs one per page. */
const legalPageIds: Record<LegalKind, string> = {
  imprint: "5b0f3c1e-6d2a-4f7b-9e1c-2a3b4c5d6e01",
  terms: "5b0f3c1e-6d2a-4f7b-9e1c-2a3b4c5d6e02",
  privacy: "5b0f3c1e-6d2a-4f7b-9e1c-2a3b4c5d6e03",
};

const titleLine = /^# (.+)$/;
const byteOrderMark = String.fromCharCode(0xfeff);

/** Splits a legal file into its title and its text; throws when the title line is missing. */
export function parseLegalFile(
  text: string,
  path: string,
): { title: string; body: string } {
  const unmarked = text.startsWith(byteOrderMark) ? text.slice(1) : text;
  const lines = unmarked.replace(/\r\n/g, "\n").split("\n");
  const title = titleLine.exec(lines[0] ?? "")?.[1]?.trim();
  if (title === undefined || title === "") {
    throw new Error(`${path} does not start with a title line "# <title>"`);
  }
  return { title, body: lines.slice(1).join("\n").trim() };
}

function isMissing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
}

function emptyGroup(group: ContentGroup): ContentGroupData {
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

export function fileContentSource({
  directory,
  readText = (path) => readFile(path, "utf8"),
}: FileContentSourceOptions): ContentSource {
  async function legalText(
    kind: LegalKind,
    language: ContentLanguage,
  ): Promise<{ title: string; body: string } | undefined> {
    // The path is built from the configured folder and the closed LegalKind and ContentLanguage
    // types, so no request input reaches it.
    const path = join(directory, "legal", language, `${kind}.md`);
    try {
      return parseLegalFile(await readText(path), path);
    } catch (error) {
      if (isMissing(error)) return undefined;
      throw error;
    }
  }

  return async (group) => {
    const data = emptyGroup(group);
    if (group !== "legal") return data;
    for (const kind of legalKinds) {
      const text: ContentGroupData["legalPages"][number]["text"] = {};
      for (const language of contentLanguages) {
        const found = await legalText(kind, language);
        if (found !== undefined) text[language] = found;
      }
      if (Object.keys(text).length > 0) {
        data.legalPages.push({ id: legalPageIds[kind], kind, text });
      }
    }
    return data;
  };
}
