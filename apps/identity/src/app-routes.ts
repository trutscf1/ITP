// The routes of `identity` (IDN-F-1 to IDN-F-38, SCF-F-5, SCF-F-21), registered on the app in
// the order of the paths they serve. Each group is a function of its own; the shared checks of
// the requests (body limit, bot check, session cookie) are built once in `sharedFor`.
import {
  confirmQuerySchema,
  type HealthReport,
  identityPaths,
  loginInputSchema,
  newPasswordInputSchema,
  registrationInputSchema,
  resetRequestInputSchema,
  type SessionInfo,
} from "@stash/contracts";
import type { Context, Hono, MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AppDeps } from "./app.ts";
import {
  fail,
  maxBodyBytes,
  readObject,
  sessionCookie,
  within,
} from "./app-http.ts";
import { logIn } from "./login.ts";
import { chooseLanguage } from "./mailer.ts";
import { register } from "./registration.ts";
import { completeReset, requestReset } from "./reset.ts";

interface Shared {
  deps: AppDeps;
  limitBody: MiddlewareHandler;
  /** IDN-F-5: a missing token is refused while CAPTCHA_ENABLED is true, else the check passes. */
  passesBotCheck(
    body: Record<string, unknown> | undefined,
    ip: string,
  ): Promise<boolean>;
  /** The session cookie of IDN-F-36: it expires with the session. */
  setSessionCookie(
    context: Context,
    token: string,
    maxAgeSeconds: number,
  ): void;
  /** The attributes of the cookie; logout clears it with the same ones. */
  cookieOptions: {
    httpOnly: true;
    sameSite: "Lax";
    path: "/";
    secure: boolean;
  };
}

function sharedFor(deps: AppDeps): Shared {
  const { config, botCheck } = deps;
  const cookieOptions = {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    secure: config.PUBLIC_ORIGIN.startsWith("https://"),
  } as const;
  return {
    deps,
    limitBody: bodyLimit({
      maxSize: maxBodyBytes,
      onError: (context) => fail(context, "validation-failed"),
    }),
    async passesBotCheck(body, ip) {
      if (!config.CAPTCHA_ENABLED) return true;
      const token =
        typeof body?.botToken === "string" ? body.botToken : undefined;
      return token !== undefined && (await botCheck.verify(token, ip));
    },
    setSessionCookie(context, token, maxAgeSeconds) {
      setCookie(context, sessionCookie, token, {
        ...cookieOptions,
        maxAge: maxAgeSeconds,
      });
    },
    cookieOptions,
  };
}

/** Registers every route on the app; the order of the calls is the order of the routes. */
export function registerRoutes(app: Hono, deps: AppDeps): void {
  const shared = sharedFor(deps);
  registerRequestLog(app, deps);
  registerHealth(app, deps);
  registerRegistration(app, shared);
  registerConfirm(app, deps);
  registerLogin(app, shared);
  registerLogout(app, shared);
  registerSession(app, shared);
  registerReset(app, shared);
  registerFallbacks(app, deps);
}

/** One entry per request: the path without its query, because the query of the confirmation
 * link holds the token (IDN-NF-4). */
function registerRequestLog(app: Hono, { logger }: AppDeps): void {
  app.use(async (context, next) => {
    const started = Date.now();
    await next();
    logger.info("request", {
      method: context.req.method,
      path: context.req.path,
      status: context.res.status,
      durationMs: Date.now() - started,
    });
  });
}

function registerHealth(app: Hono, { config, probes }: AppDeps): void {
  app.get(identityPaths.health, async (context) => {
    const timeout = config.HEALTH_CHECK_TIMEOUT_MS;
    const [database, sessionStore] = await Promise.all([
      within(probes.database, timeout),
      within(probes.sessionStore, timeout),
    ]);
    const checks: HealthReport["checks"] = [
      { name: "relational-database", essential: true, status: database },
      { name: "session-store", essential: true, status: sessionStore },
    ];
    const report: HealthReport = {
      unit: "identity",
      version: config.APP_VERSION,
      status: checks.some((check) => check.status === "down") ? "down" : "ok",
      checks,
    };
    return context.json(report);
  });
}

// IDN-F-1 to IDN-F-6, IDN-F-30, IDN-F-35. Order: a body above maxBodyBytes is refused unread
// (IDN-E-1), then the request throttle counts every request, then the closed registration,
// then the bot check "before anything else" of the input (IDN-F-5), then the input (IDN-E-1).
// The e-mail goes out after the answer (IDN-F-6, IDN-E-11).
function registerRegistration(app: Hono, shared: Shared): void {
  const { deps, limitBody, passesBotCheck } = shared;
  const { config, auth, mailer, clock, clientAddress, throttle, afterAnswer } =
    deps;
  app.post(identityPaths.register, limitBody, async (context) => {
    const ip = await clientAddress(context);
    const counted = await throttle.countRequest(ip);
    if (!counted.ok) {
      return fail(context, "too-many-requests", {
        "Retry-After": String(counted.retryAfterSeconds),
      });
    }
    if (!config.REGISTRATION_ENABLED)
      return fail(context, "registration-closed");

    const body = await readObject(context);
    if (!(await passesBotCheck(body, ip))) {
      return fail(context, "bot-check-failed");
    }

    const parsed = registrationInputSchema.safeParse(body);
    if (!parsed.success) return fail(context, "validation-failed");

    const outgoing = await register(
      {
        auth,
        mailer,
        clock,
        confirmationLinkTtlHours: config.CONFIRMATION_LINK_TTL_HOURS,
      },
      parsed.data,
      chooseLanguage(context.req.header("accept-language")),
    );
    if (outgoing) afterAnswer.run("registration", outgoing);
    return context.json({ status: "check-mailbox" as const }, 202);
  });
}

// IDN-F-4, IDN-E-7: the link works once; every other case leads to the invalid-link page.
function registerConfirm(app: Hono, { auth, clock }: AppDeps): void {
  app.get(identityPaths.confirm, async (context) => {
    const query = confirmQuerySchema.safeParse({
      token: context.req.query("token"),
    });
    const confirmed = query.success
      ? await auth.confirm(query.data.token, clock())
      : false;
    return context.redirect(
      confirmed ? "/login?confirmed=1" : "/link-invalid?kind=confirm",
      303,
    );
  });
}

// IDN-F-7, IDN-F-9, IDN-F-11, IDN-E-4 to IDN-E-6: the order of the login is in login.ts.
function registerLogin(app: Hono, shared: Shared): void {
  const { deps, limitBody, setSessionCookie } = shared;
  const {
    config,
    auth,
    sessions,
    throttle,
    mailer,
    afterAnswer,
    clock,
    clientAddress,
  } = deps;
  app.post(identityPaths.login, limitBody, async (context) => {
    const parsed = loginInputSchema.safeParse(await readObject(context));
    if (!parsed.success) return fail(context, "validation-failed");
    const result = await logIn(
      {
        auth,
        sessions,
        throttle,
        mailer,
        afterAnswer,
        clock,
        confirmationLinkTtlHours: config.CONFIRMATION_LINK_TTL_HOURS,
      },
      parsed.data,
      {
        ip: await clientAddress(context),
        userAgent: context.req.header("user-agent") ?? "",
        language: chooseLanguage(context.req.header("accept-language")),
      },
    );
    switch (result.kind) {
      case "locked":
        return fail(context, "too-many-requests", {
          "Retry-After": String(result.retryAfterSeconds),
        });
      case "invalid-credentials":
      case "address-not-confirmed":
        return fail(context, result.kind);
      case "logged-in": {
        setSessionCookie(context, result.token, result.maxAgeSeconds);
        return context.json(result.info);
      }
    }
  });
}

// IDN-F-8: ends the session at once; without a valid session the answer is the same.
function registerLogout(app: Hono, { deps, cookieOptions }: Shared): void {
  const { sessions } = deps;
  app.post(identityPaths.logout, async (context) => {
    const token = getCookie(context, sessionCookie);
    if (token) await sessions.delete(token);
    deleteCookie(context, sessionCookie, cookieOptions);
    return context.body(null, 204);
  });
}

// IDN-F-37, IDN-F-34, IDN-E-9: the session check of every unit (ADR-0007). A renewal sends the
// cookie again with the new lifetime (IDN-F-36).
function registerSession(app: Hono, { deps, setSessionCookie }: Shared): void {
  const { auth, sessions, clock } = deps;
  app.get(identityPaths.session, async (context) => {
    const token = getCookie(context, sessionCookie);
    const session = token ? await sessions.read(token, clock()) : undefined;
    if (!token || !session) return fail(context, "no-session");
    const account = await auth.accountById(session.record.accountId);
    if (!account) {
      await sessions.delete(token);
      return fail(context, "no-session");
    }
    if (session.renewedMaxAgeSeconds !== undefined) {
      setSessionCookie(context, token, session.renewedMaxAgeSeconds);
    }
    const info: SessionInfo = {
      userId: session.record.userId,
      name: account.name,
      email: account.email,
    };
    return context.json(info);
  });
}

// IDN-F-25 to IDN-F-27, IDN-F-28, IDN-F-29, IDN-F-33, IDN-F-35, IDN-F-5, IDN-E-7: the request
// throttle, then the bot check, then the input; the answer is the same for every address, and the
// e-mail goes out after it (IDN-E-11). A password that breaks the rules is refused before the
// link is used (IDN-F-26).
function registerReset(app: Hono, shared: Shared): void {
  const { deps, limitBody, passesBotCheck } = shared;
  const {
    config,
    auth,
    sessions,
    mailer,
    clock,
    clientAddress,
    throttle,
    afterAnswer,
  } = deps;
  const resetDeps = {
    auth,
    sessions,
    mailer,
    clock,
    resetLinkTtlMinutes: config.RESET_LINK_TTL_MINUTES,
  };
  app.post(identityPaths.resetRequest, limitBody, async (context) => {
    const ip = await clientAddress(context);
    const counted = await throttle.countRequest(ip);
    if (!counted.ok) {
      return fail(context, "too-many-requests", {
        "Retry-After": String(counted.retryAfterSeconds),
      });
    }
    const body = await readObject(context);
    if (!(await passesBotCheck(body, ip))) {
      return fail(context, "bot-check-failed");
    }
    const parsed = resetRequestInputSchema.safeParse(body);
    if (!parsed.success) return fail(context, "validation-failed");
    const outgoing = await requestReset(
      resetDeps,
      parsed.data,
      chooseLanguage(context.req.header("accept-language")),
    );
    if (outgoing) afterAnswer.run("reset", outgoing);
    return context.json({ status: "check-mailbox" as const }, 202);
  });

  app.post(identityPaths.reset, limitBody, async (context) => {
    const parsed = newPasswordInputSchema.safeParse(await readObject(context));
    if (!parsed.success) return fail(context, "validation-failed");
    const done = await completeReset(resetDeps, parsed.data);
    if (!done) return fail(context, "link-invalid");
    return context.body(null, 204);
  });
}

// A known path with another method is 405, an unknown path 404, a failure inside 500; none of
// them carries internals (SCF-F-21, SCF-NF-4).
function registerFallbacks(app: Hono, { logger }: AppDeps): void {
  const methods: Record<string, string> = {
    [identityPaths.health]: "GET",
    [identityPaths.register]: "POST",
    [identityPaths.confirm]: "GET",
    [identityPaths.login]: "POST",
    [identityPaths.logout]: "POST",
    [identityPaths.session]: "GET",
    [identityPaths.resetRequest]: "POST",
    [identityPaths.reset]: "POST",
  };
  for (const [path, allowed] of Object.entries(methods)) {
    app.all(path, (context) =>
      fail(context, "method-not-allowed", { Allow: allowed }),
    );
  }
  app.notFound((context) => fail(context, "not-found"));
  app.onError((error, context) => {
    logger.error("request failed", { path: context.req.path, error });
    return fail(context, "internal-error");
  });
}
