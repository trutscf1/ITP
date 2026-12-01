import {
  type ContentLanguage,
  contentLanguages,
  type LegalKind,
  legalKinds,
} from "@stash/contracts/cms";
import { notFound } from "next/navigation";
import { connection } from "next/server.js";
import type { ReactElement } from "react";
import { contentClient } from "../../../../public-content/instance.ts";
import {
  LegalPageView,
  PageFrame,
} from "../../../../public-content/page-frame.ts";
import { resolveLegalPage } from "../../../../public-content/page-resolution.ts";

const isLanguage = (value: string): value is ContentLanguage =>
  (contentLanguages as readonly string[]).includes(value);
const isLegalKind = (value: string): value is LegalKind =>
  (legalKinds as readonly string[]).includes(value);

// `/<l>/legal/<kind>` (concept public-content.md §8, slice 3a #182; #184): the legal page from the
// Markdown files of apps/web/content, read at most once per CONTENT_REFRESH_SECONDS, in the frame
// with the footer. Rendered on every request, so a changed file shows without a new build.
export default async function LegalPage({
  params,
}: PageProps<"/[lang]/legal/[kind]">): Promise<ReactElement> {
  await connection();
  const { lang, kind } = await params;
  if (!isLanguage(lang) || !isLegalKind(kind)) notFound();
  const result = await resolveLegalPage(kind, lang, contentClient());
  return (
    <PageFrame language={lang}>
      <LegalPageView {...result} />
    </PageFrame>
  );
}
