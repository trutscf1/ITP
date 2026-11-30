/**
 * Module rich-text (`gam-ai-knowledge/concepts/public-content.md` §8 "Rich text markup", §16
 * rich-text; PUB-F-36, PUB-C-3): turns the rich text of a content entry into blocks and inline
 * parts. Only the elements of the table in §8 have a meaning; everything else, raw markup
 * elements and links with another scheme included, stays plain text. The result is drawn by
 * React as text, so no markup of the source can reach the page.
 */

export interface RichInline {
  kind: "text" | "bold" | "italic" | "link";
  text: string;
  address?: string;
}

export interface RichBlock {
  kind: "paragraph" | "heading" | "unordered-list" | "ordered-list";
  level?: number;
  /** The parts of a paragraph or a heading. */
  inlines: RichInline[];
  /** The items of a list, each a list of parts. */
  items: RichInline[][];
}

const heading = /^(#{2,4}) (.*)$/;
const unorderedItem = /^- (.*)$/;
const orderedItem = /^\d+\. (.*)$/;

/** A list item line: its list kind and text, or null for any other line. */
function listItem(
  line: string,
): { kind: "unordered-list" | "ordered-list"; text: string } | null {
  const unordered = unorderedItem.exec(line);
  if (unordered) return { kind: "unordered-list", text: unordered[1] ?? "" };
  const ordered = orderedItem.exec(line);
  return ordered ? { kind: "ordered-list", text: ordered[1] ?? "" } : null;
}

const allowedAddress = /^(https?:\/\/|mailto:|\/)/;

/** Appends text, joining it with a text part right before it. */
function pushText(parts: RichInline[], text: string): void {
  const last = parts.at(-1);
  if (last?.kind === "text") last.text += text;
  else parts.push({ kind: "text", text });
}

/** `[text](address)` at `start`, or undefined when it is not a link of §8. */
function linkAt(
  line: string,
  start: number,
): { inline: RichInline; end: number } | undefined {
  const middle = line.indexOf("](", start + 1);
  if (middle === -1) return undefined;
  const close = line.indexOf(")", middle + 2);
  if (close === -1) return undefined;
  const text = line.slice(start + 1, middle);
  const address = line.slice(middle + 2, close);
  if (
    text === "" ||
    text.includes("[") ||
    address === "" ||
    /\s/.test(address) ||
    !allowedAddress.test(address)
  ) {
    return undefined;
  }
  return { inline: { kind: "link", text, address }, end: close + 1 };
}

/** The inline parts of one line, scanned left to right; marks do not nest (rule 2). */
export function inlines(line: string): RichInline[] {
  const parts: RichInline[] = [];
  let at = 0;
  while (at < line.length) {
    if (line.startsWith("![", at)) {
      // An image is not part of the markup: its characters stay text, also the link-like rest.
      pushText(parts, "![");
      at += 2;
      continue;
    }
    if (line.startsWith("**", at)) {
      const close = line.indexOf("**", at + 2);
      if (close > at + 2) {
        parts.push({ kind: "bold", text: line.slice(at + 2, close) });
        at = close + 2;
        continue;
      }
    } else if (line[at] === "*") {
      const close = line.indexOf("*", at + 1);
      if (close > at + 1) {
        parts.push({ kind: "italic", text: line.slice(at + 1, close) });
        at = close + 1;
        continue;
      }
    } else if (line[at] === "[") {
      const link = linkAt(line, at);
      if (link !== undefined) {
        parts.push(link.inline);
        at = link.end;
        continue;
      }
    }
    pushText(parts, line.charAt(at));
    at += 1;
  }
  return parts;
}

/** The blocks of a rich text (rule 1): line starts decide the block, blank lines end one. */
export function render(source: string): RichBlock[] {
  const blocks: RichBlock[] = [];
  let paragraph: string[] = [];
  let list: {
    kind: "unordered-list" | "ordered-list";
    items: string[];
  } | null = null;

  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({
        kind: "paragraph",
        inlines: inlines(paragraph.join(" ")),
        items: [],
      });
      paragraph = [];
    }
    if (list !== null) {
      blocks.push({
        kind: list.kind,
        inlines: [],
        items: list.items.map(inlines),
      });
      list = null;
    }
  };

  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      flush();
      continue;
    }
    const headingMatch = heading.exec(line);
    if (headingMatch) {
      flush();
      blocks.push({
        kind: "heading",
        level: (headingMatch[1] ?? "##").length,
        inlines: inlines(headingMatch[2] ?? ""),
        items: [],
      });
      continue;
    }
    const item = listItem(line);
    if (item) {
      if (paragraph.length > 0 || (list !== null && list.kind !== item.kind))
        flush();
      list ??= { kind: item.kind, items: [] };
      list.items.push(item.text);
      continue;
    }
    if (list !== null) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}
