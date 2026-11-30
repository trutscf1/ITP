import type { ContentGroupData } from "@stash/contracts/cms";

/** The group `legal` with one privacy policy in German, for the tests of this folder. */
export function legalData(privacyBody: string): ContentGroupData {
  return {
    group: "legal",
    landingSections: [],
    images: [],
    helpCategories: [],
    helpArticles: [],
    changelogEntries: [],
    legalPages: [
      {
        id: "0b6a8e7c-2f4d-5a1b-9c3e-1d2f3a4b5c6d",
        kind: "privacy",
        text: { de: { title: "Datenschutz", body: privacyBody } },
      },
    ],
  };
}
