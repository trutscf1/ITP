// M1 Server (gam-ai-knowledge/concepts/identity.md §16): the HTTP application of `identity` below
// the prefix /api/identity, which the reverse proxy strips (scaffolding.md §8). The routes are in
// app-routes.ts, the error answers and body helpers in app-http.ts. Everything the routes need is
// passed in, so the tests start the same app with a stub for the bot check and a clock of their own.
import type { IdentityConfig } from "@stash/contracts";
import { Hono } from "hono";
import type { AfterAnswer } from "./after-answer.ts";
import { registerRoutes } from "./app-routes.ts";
import type { AuthCore } from "./auth-core.ts";
import type { BotCheck } from "./bot-check.ts";
import type { ClientAddress } from "./client-ip.ts";
import type { Logger } from "./logger.ts";
import type { Mailer } from "./mailer.ts";
import type { SessionStore } from "./sessions.ts";
import type { Throttle } from "./throttle.ts";

export { maxBodyBytes, sessionCookie } from "./app-http.ts";

/** The essential dependencies of `identity`, as checks that reject when the dependency is down. */
export interface Probes {
  database: () => Promise<void>;
  sessionStore: () => Promise<void>;
}

export interface AppDeps {
  config: IdentityConfig;
  auth: AuthCore;
  sessions: SessionStore;
  throttle: Throttle;
  /** Used only while CAPTCHA_ENABLED is true. */
  botCheck: BotCheck;
  mailer: Mailer;
  /** Runs the e-mails after the answer (IDN-F-6, IDN-E-11). */
  afterAnswer: AfterAnswer;
  logger: Logger;
  clock: () => Date;
  /** The address the throttle counts: X-Forwarded-For only from the reverse proxy (Q352). */
  clientAddress: ClientAddress;
  probes: Probes;
}

export function createApp(deps: AppDeps): Hono {
  const app = new Hono();
  registerRoutes(app, deps);
  return app;
}
