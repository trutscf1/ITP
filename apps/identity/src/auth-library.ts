// The configuration of the authentication library (IDN-C-2, scaffolding.md §8): its tables are
// mapped onto auth_users, auth_accounts, auth_sessions, and auth_verifications, and it takes the
// password hash of IDN-C-2. The pool belongs to the library; our own statements go through `@stash/db`.
import { hash, verify } from "@node-rs/argon2";
import { maxPasswordLength, minPasswordLength } from "@stash/contracts";
import { betterAuth } from "better-auth";
import type pg from "pg";
import type { Logger } from "./logger.ts";

/** OWASP parameters for Argon2id (STACK.md §3): 19 MiB, 2 iterations, parallelism 1. */
export const argon2 = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export interface LibraryOptions {
  publicOrigin: string;
  secret: string;
  logger: Logger;
}

/** The library's own messages carry no arguments here: they could hold values (IDN-NF-4). */
function libraryLogger(logger: Logger) {
  return {
    level: "warn" as const,
    log: (level: string, message: string) => {
      if (level === "error" || level === "warn") {
        logger[level]("authentication library", { message });
      }
    },
  };
}

const passwordOptions = {
  enabled: true,
  requireEmailVerification: true,
  minPasswordLength,
  maxPasswordLength,
  password: {
    hash: (password: string) => hash(password, argon2),
    verify: async ({
      hash: stored,
      password,
    }: {
      hash: string;
      password: string;
    }) => {
      try {
        return await verify(stored, password);
      } catch {
        return false;
      }
    },
  },
};

/** The mapping of the library's tables and columns onto the names of scaffolding.md §8. */
const tables = {
  user: {
    modelName: "auth_users",
    fields: {
      emailVerified: "email_verified",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
  account: {
    modelName: "auth_accounts",
    fields: {
      userId: "user_id",
      accountId: "account_id",
      providerId: "provider_id",
      accessToken: "access_token",
      refreshToken: "refresh_token",
      idToken: "id_token",
      accessTokenExpiresAt: "access_token_expires_at",
      refreshTokenExpiresAt: "refresh_token_expires_at",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
  session: {
    modelName: "auth_sessions",
    fields: {
      userId: "user_id",
      expiresAt: "expires_at",
      ipAddress: "ip_address",
      userAgent: "user_agent",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
  verification: {
    modelName: "auth_verifications",
    fields: {
      expiresAt: "expires_at",
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  },
};

/** Creates the library on the pool; the options are those of IDN-C-2 and scaffolding.md §8. */
export function createLibrary(options: LibraryOptions, pool: pg.Pool) {
  return betterAuth({
    baseURL: options.publicOrigin,
    secret: options.secret,
    database: pool,
    telemetry: { enabled: false },
    logger: libraryLogger(options.logger),
    emailAndPassword: passwordOptions,
    user: tables.user,
    account: tables.account,
    session: tables.session,
    verification: tables.verification,
  });
}

export type Library = ReturnType<typeof createLibrary>;
export type LibraryContext = Awaited<Library["$context"]>;
