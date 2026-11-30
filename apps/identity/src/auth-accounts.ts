// The account and link operations of AuthCore (IDN-US-1, IDN-F-6, IDN-F-25 to IDN-F-31): every
// change of an account or its links runs in one transaction of the authentication library's
// adapter, so a link is used once and a confirmed account is never changed by a registration again.
import type { Account, AuthCore } from "./auth-core.ts";
import type { LibraryContext } from "./auth-library.ts";
import {
  confirmationLinksOf,
  confirmationPrefix,
  insertConfirmationLink,
  insertLink,
  type LinkAdapter,
  linkGone,
  linksOf,
  resetPrefix,
  validResetLink,
} from "./auth-links.ts";
import { hashToken } from "./token-hash.ts";

export async function findAccount(
  context: LibraryContext,
  email: string,
): Promise<Account | undefined> {
  const found = await context.internalAdapter.findUserByEmail(email, {
    includeAccounts: true,
  });
  if (!found) return undefined;
  const credential = found.accounts.find(
    (account) => account.providerId === "credential",
  );
  return {
    id: found.user.id,
    name: found.user.name,
    email: found.user.email,
    emailVerified: found.user.emailVerified,
    passwordHash: credential?.password ?? undefined,
  };
}

export async function accountById(context: LibraryContext, id: string) {
  const user = await context.internalAdapter.findUserById(id);
  return user ? { name: user.name, email: user.email } : undefined;
}

export function createAccount(
  adapter: LinkAdapter,
  {
    name,
    email,
    passwordHash,
    now,
    validityHours,
  }: Parameters<AuthCore["createAccount"]>[0],
) {
  return adapter.transaction(async (db) => {
    const user = await db.create<Record<string, unknown>, { id: string }>({
      model: "user",
      data: {
        name,
        email,
        emailVerified: false,
        createdAt: now,
        updatedAt: now,
      },
    });
    await db.create({
      model: "account",
      data: {
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      },
    });
    const token = await insertConfirmationLink(db, user.id, now, validityHours);
    return { id: user.id, token };
  });
}

export function replaceUnconfirmed(
  adapter: LinkAdapter,
  id: string,
  {
    name,
    passwordHash,
    now,
    validityHours,
  }: Parameters<AuthCore["replaceUnconfirmed"]>[1],
) {
  return adapter.transaction(async (db) => {
    // Only while the account is still unconfirmed; `createdAt` restarts the clean-up
    // period of IDN-F-31 (Q346).
    // A confirmation between the lookup of the registration and this update leaves no row to
    // change; then nothing of the confirmed account is touched (IDN-F-6).
    const unconfirmed = await db.updateMany({
      model: "user",
      where: [
        { field: "id", value: id },
        { field: "emailVerified", value: false },
      ],
      update: { name, createdAt: now, updatedAt: now },
    });
    if (unconfirmed !== 1) return undefined;
    await db.updateMany({
      model: "account",
      where: [
        { field: "userId", value: id },
        { field: "providerId", value: "credential" },
      ],
      update: { password: passwordHash, updatedAt: now },
    });
    await db.deleteMany({
      model: "verification",
      where: confirmationLinksOf(id),
    });
    return insertConfirmationLink(db, id, now, validityHours);
  });
}

export function replaceConfirmationLink(
  adapter: LinkAdapter,
  id: string,
  now: Date,
  validityHours: number,
) {
  return adapter.transaction(async (db) => {
    await db.deleteMany({
      model: "verification",
      where: confirmationLinksOf(id),
    });
    return insertConfirmationLink(db, id, now, validityHours);
  });
}

export async function confirm(
  adapter: LinkAdapter,
  token: string,
  now: Date,
): Promise<boolean> {
  const identifier = `${confirmationPrefix}${hashToken(token)}`;
  try {
    return await adapter.transaction(async (db) => {
      const link = await db.findOne<{ value: string; expiresAt: Date }>({
        model: "verification",
        where: [{ field: "identifier", value: identifier }],
      });
      if (!link) return false;
      const valid = new Date(link.expiresAt).getTime() > now.getTime();
      // The account row is changed before the link is taken: a registration again holds
      // that row while it replaces the links (IDN-F-6), so the confirmation waits for it.
      const confirmed = valid
        ? await db.updateMany({
            model: "user",
            where: [
              { field: "id", value: link.value },
              { field: "emailVerified", value: false },
            ],
            update: { emailVerified: true, updatedAt: now },
          })
        : 0;
      // Only the request that deletes the link uses it (IDN-F-4, IDN-NF-5); a link that a
      // registration again deleted in the meantime confirms nothing.
      const used = await db.deleteMany({
        model: "verification",
        where: [{ field: "identifier", value: identifier }],
      });
      if (used !== 1) throw linkGone;
      if (!valid) return false;
      if (confirmed === 1) return true;
      // Already confirmed: the link is used up, and the answer stays the same.
      return (
        (await db.findOne({
          model: "user",
          where: [{ field: "id", value: link.value }],
        })) !== null
      );
    });
  } catch (error) {
    if (error === linkGone) return false;
    throw error;
  }
}

export function replaceResetLink(
  adapter: LinkAdapter,
  id: string,
  now: Date,
  validityMinutes: number,
) {
  return adapter.transaction(async (db) => {
    await db.deleteMany({
      model: "verification",
      where: linksOf(id, resetPrefix),
    });
    return insertLink(db, resetPrefix, id, now, validityMinutes * 60_000);
  });
}

export function resetPassword(
  adapter: LinkAdapter,
  token: string,
  passwordHash: string,
  now: Date,
) {
  return adapter.transaction(async (db) => {
    const identifier = `${resetPrefix}${hashToken(token)}`;
    const link = await validResetLink(db, token, now);
    if (!link) return undefined;
    // Only the request that deletes the link uses it (single use, IDN-F-25).
    const used = await db.deleteMany({
      model: "verification",
      where: [{ field: "identifier", value: identifier }],
    });
    if (used !== 1) return undefined;
    const id = link;
    const replaced = await db.updateMany({
      model: "account",
      where: [
        { field: "userId", value: id },
        { field: "providerId", value: "credential" },
      ],
      update: { password: passwordHash, updatedAt: now },
    });
    // An account without a password yet gets its credential now (IDN-F-27).
    if (replaced === 0) {
      await db.create({
        model: "account",
        data: {
          userId: id,
          providerId: "credential",
          accountId: id,
          password: passwordHash,
          createdAt: now,
          updatedAt: now,
        },
      });
    }
    await db.update({
      model: "user",
      where: [{ field: "id", value: id }],
      update: { emailVerified: true, updatedAt: now },
    });
    await db.deleteMany({
      model: "verification",
      where: linksOf(id, resetPrefix),
    });
    return id;
  });
}
