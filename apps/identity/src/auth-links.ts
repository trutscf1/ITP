// The open links of an account (concept §8, "Confirmation and reset tokens"). Each link is stored
// as the hash of its token only (IDN-NF-5), under a prefix that tells its kind.
import { randomBytes } from "node:crypto";
import type { Where } from "better-auth";
import type { LibraryContext } from "./auth-library.ts";
import { hashToken } from "./token-hash.ts";

export const confirmationPrefix = "confirm:";
export const resetPrefix = "reset:";

/** The adapter of the library, the access the link operations need. */
export type LinkAdapter = LibraryContext["adapter"];

/** Thrown inside a transaction to undo it when its link was used or replaced meanwhile. */
export const linkGone = new Error("the link is gone");

/** The open links of one kind of one account. */
export function linksOf(id: string, prefix: string): Where[] {
  return [
    { field: "value", value: id },
    { field: "identifier", operator: "starts_with", value: prefix },
  ];
}

/** The open confirmation links of one account. */
export function confirmationLinksOf(id: string): Where[] {
  return linksOf(id, confirmationPrefix);
}

/** Stores a new link of the account through `db`; returns its token (IDN-NF-5). */
export async function insertLink(
  db: Pick<LinkAdapter, "create">,
  prefix: string,
  id: string,
  now: Date,
  validityMs: number,
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.create({
    model: "verification",
    data: {
      identifier: `${prefix}${hashToken(token)}`,
      value: id,
      expiresAt: new Date(now.getTime() + validityMs),
      createdAt: now,
      updatedAt: now,
    },
  });
  return token;
}

export const insertConfirmationLink = (
  db: Pick<LinkAdapter, "create">,
  id: string,
  now: Date,
  validityHours: number,
) => insertLink(db, confirmationPrefix, id, now, validityHours * 3_600_000);

/** The account of a reset link that exists and has not expired at `now`. */
export async function validResetLink(
  db: Pick<LinkAdapter, "findOne">,
  token: string,
  now: Date,
): Promise<string | undefined> {
  const link = await db.findOne<{ value: string; expiresAt: Date }>({
    model: "verification",
    where: [
      { field: "identifier", value: `${resetPrefix}${hashToken(token)}` },
    ],
  });
  if (!link || new Date(link.expiresAt).getTime() <= now.getTime()) {
    return undefined;
  }
  return link.value;
}
