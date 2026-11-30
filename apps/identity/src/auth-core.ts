// M2 AuthCore (gam-ai-knowledge/concepts/identity.md §16): the operations of IDN-US-1 and the
// other stories on top of the authentication library (auth-library.ts) — accounts, confirmation
// and reset links (auth-links.ts), and the removal of unconfirmed accounts. Sessions are kept in
// the session store (sessions.ts), not by the library. The `users` row is written only by the
// database trigger of SCF-F-24 (concept §14); nothing here writes it, and `memberId` only reads it.
// Every statement of our own goes through the access layer `@stash/db` (SCF-C-19).
import { randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { createDb } from "@stash/db";
import pg from "pg";
import {
  accountById,
  confirm,
  createAccount,
  findAccount,
  replaceConfirmationLink,
  replaceResetLink,
  replaceUnconfirmed,
  resetPassword,
} from "./auth-accounts.ts";
import { argon2, createLibrary } from "./auth-library.ts";
import { validResetLink } from "./auth-links.ts";
import type { Logger } from "./logger.ts";

export interface Account {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  /** The hash of the credential account, if the account has one. */
  passwordHash: string | undefined;
}

export interface AuthCore {
  hashPassword(password: string): Promise<string>;
  /** True when the password matches the hash; false for a malformed hash. */
  verifyPassword(passwordHash: string, password: string): Promise<boolean>;
  /** Spends the time of a verification on a dummy hash, for an address without an account (IDN-F-11). */
  verifyDummy(password: string): Promise<void>;
  findAccount(email: string): Promise<Account | undefined>;
  /** Name and address of an account, for the session check (IDN-F-37); undefined when gone. */
  accountById(id: string): Promise<{ name: string; email: string } | undefined>;
  /**
   * Creates an unconfirmed account with its credential and its confirmation link, in one
   * transaction (IDN-F-4); the database creates its `users` row. Returns the id and the token.
   */
  createAccount(input: {
    name: string;
    email: string;
    passwordHash: string;
    now: Date;
    validityHours: number;
  }): Promise<{ id: string; token: string }>;
  /**
   * IDN-F-6, IDN-F-31: replaces name and hash of an unconfirmed account, restarts its clean-up
   * period, and replaces its links by a new one, in one transaction. Returns the new token, or
   * undefined, changing nothing, when the account was confirmed in the meantime.
   */
  replaceUnconfirmed(
    id: string,
    input: {
      name: string;
      passwordHash: string;
      now: Date;
      validityHours: number;
    },
  ): Promise<string | undefined>;
  /**
   * IDN-E-5: replaces the confirmation links of the account by a new one, valid for
   * `validityHours`; only its hash is stored (IDN-NF-5). Returns the token.
   */
  replaceConfirmationLink(
    id: string,
    now: Date,
    validityHours: number,
  ): Promise<string>;
  /** Uses the link once: confirms the address and returns true, or returns false for an invalid link. */
  confirm(token: string, now: Date): Promise<boolean>;
  /**
   * IDN-F-25: replaces the reset links of the account by a new one, valid for `validityMinutes`;
   * only its hash is stored (IDN-NF-5). Returns the token.
   */
  replaceResetLink(
    id: string,
    now: Date,
    validityMinutes: number,
  ): Promise<string>;
  /** The account of a reset link that is still valid at `now`, without using it up. */
  resetLinkAccount(token: string, now: Date): Promise<string | undefined>;
  /**
   * IDN-F-25 to IDN-F-27, IDN-F-33: uses the reset link once — replaces the password hash,
   * confirms the address, and deletes every reset link of the account, in one transaction.
   * Returns the account id, or undefined when the link was used or expired in the meantime.
   */
  resetPassword(
    token: string,
    passwordHash: string,
    now: Date,
  ): Promise<string | undefined>;
  /** The id of the `users` row of an account (SCF-F-24). */
  memberId(accountId: string): Promise<string | undefined>;
  /**
   * IDN-F-31: deletes the accounts still unconfirmed whose registration (`created_at`, set again
   * by a registration, IDN-F-6) is older than `before`, with their links. Returns how many.
   */
  removeUnconfirmed(before: Date): Promise<number>;
  /** An essential dependency check (SCF-F-7): rejects when the database does not answer. */
  checkDatabase(): Promise<void>;
  close(): Promise<void>;
}

export interface AuthCoreOptions {
  databaseUrl: string;
  secret: string;
  publicOrigin: string;
  logger: Logger;
}

export async function createAuthCore(
  options: AuthCoreOptions,
): Promise<AuthCore> {
  const pool = new pg.Pool({ connectionString: options.databaseUrl, max: 10 });
  // An idle connection that breaks is not a failure of a request; the pool replaces it.
  pool.on("error", (error) => {
    options.logger.warn("database connection lost", { error });
  });
  const db = createDb(options.databaseUrl);
  try {
    return await assemble(options, pool, db);
  } catch (error) {
    // A failed set-up leaves no open connections behind.
    await Promise.allSettled([pool.end(), db.close()]);
    throw error;
  }
}

async function assemble(
  options: AuthCoreOptions,
  pool: pg.Pool,
  db: ReturnType<typeof createDb>,
): Promise<AuthCore> {
  const auth = createLibrary(options, pool);
  const context = await auth.$context;
  const dummyHash = await hash(randomBytes(16).toString("hex"), argon2);
  const { adapter } = context;

  return {
    hashPassword: (password) => context.password.hash(password),
    verifyPassword: (passwordHash, password) =>
      context.password.verify({ hash: passwordHash, password }),
    async verifyDummy(password) {
      await context.password.verify({ hash: dummyHash, password });
    },
    findAccount: (email) => findAccount(context, email),
    accountById: (id) => accountById(context, id),
    createAccount: (input) => createAccount(adapter, input),
    replaceUnconfirmed: (id, input) => replaceUnconfirmed(adapter, id, input),
    replaceConfirmationLink: (id, now, validityHours) =>
      replaceConfirmationLink(adapter, id, now, validityHours),
    confirm: (token, now) => confirm(adapter, token, now),
    replaceResetLink: (id, now, validityMinutes) =>
      replaceResetLink(adapter, id, now, validityMinutes),
    resetLinkAccount: (token, now) => validResetLink(adapter, token, now),
    resetPassword: (token, passwordHash, now) =>
      resetPassword(adapter, token, passwordHash, now),

    ...maintenance(db, pool),
  };
}

/** The reads and the clean-up of our own tables, and the release of the connections. */
function maintenance(
  db: ReturnType<typeof createDb>,
  pool: pg.Pool,
): Pick<
  AuthCore,
  "memberId" | "removeUnconfirmed" | "checkDatabase" | "close"
> {
  return {
    async memberId(accountId) {
      const member = await db.orm.public.User.select("id").first({
        authUserId: accountId,
      });
      return member?.id;
    },

    async removeUnconfirmed(before) {
      // One conditional delete, no read of candidates before it: an account confirmed or
      // registered again meanwhile no longer matches and stays (IDN-F-31, Q346). Credentials
      // and `users` row go with the account (foreign keys with ON DELETE CASCADE); every link
      // of the accounts removed by this statement, whatever its kind, goes in the same
      // statement, and the links of every other account stay.
      const { affectedRows } = await db.execute(
        db.raw.sql`
          WITH removed AS (
            DELETE FROM auth_users
            WHERE email_verified = false AND created_at < ${before.toISOString()}::timestamptz
            RETURNING id
          ), links AS (
            DELETE FROM auth_verifications WHERE value IN (SELECT id FROM removed)
          )
          SELECT id FROM removed`
          .affectedCount()
          .build(),
      );
      return affectedRows;
    },

    async checkDatabase() {
      await db.orm.public.User.select("id").limit(1).all();
    },

    async close() {
      await Promise.all([pool.end(), db.close()]);
    },
  };
}
