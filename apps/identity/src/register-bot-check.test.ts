// Acceptance tests of the bot check of registration (IDN-T-5, gam-ai-knowledge/concepts/identity.md §17).
//  Needs TEST_DATABASE_URL and TEST_REDIS_URL; skipped without them (gam-ai-knowledge/concepts/identity.md §17).
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { skip } from "./test-support/database.ts";
import {
  address,
  botCheckStub,
  registration,
  type Stack,
  startIdentity,
  startStack,
} from "./test-support/harness.ts";

const _accepted = { status: "check-mailbox" };

describe(
  "IDN-T-5 IDN-AC-1.5 IDN-F-5 IDN-E-2 bot check on and off",
  { skip },
  () => {
    let stack: Stack;
    before(async () => {
      stack = await startStack();
    });
    after(async () => {
      await stack?.stop();
    });

    const captcha = {
      CAPTCHA_ENABLED: "true",
      CAPTCHA_SITE_KEY: "site",
      CAPTCHA_SECRET_KEY: "secret",
    };

    it("IDN-T-5 IDN-AC-1.5 refuses with bot-check-failed while the stub answers no, accepts when it answers yes, and asks nothing while switched off", async () => {
      const no = botCheckStub(false);
      const refusing = await startIdentity(stack, {
        env: captcha,
        botCheck: no,
      });
      const email = address();
      const refused = await refusing.post(
        "/register",
        registration(email, { botToken: "t" }),
      );
      assert.equal(refused.status, 400);
      assert.deepEqual(refused.body, {
        code: "bot-check-failed",
        message: "The bot check failed.",
      });
      assert.equal(no.calls, 1);
      const stored = await stack.database.query(
        "SELECT 1 FROM auth_users WHERE email = $1",
        [email],
      );
      assert.equal(stored.length, 0);
      await refusing.close();

      const yes = botCheckStub(true);
      const accepting = await startIdentity(stack, {
        env: captcha,
        botCheck: yes,
      });
      const ok = await accepting.post(
        "/register",
        registration(email, { botToken: "t" }),
      );
      assert.equal(ok.status, 202);
      assert.equal(yes.calls, 1);
      await accepting.close();

      const never = botCheckStub(false);
      const off = await startIdentity(stack, {
        env: { CAPTCHA_ENABLED: "false" },
        botCheck: never,
      });
      const free = await off.post("/register", registration(address()));
      assert.equal(free.status, 202);
      assert.equal(never.calls, 0);
      await off.close();
    });

    it("IDN-T-5 IDN-AC-1.5 IDN-E-2 refuses a missing token without asking the provider", async () => {
      const stub = botCheckStub(true);
      const running = await startIdentity(stack, {
        env: captcha,
        botCheck: stub,
      });
      const reply = await running.post("/register", registration(address()));
      assert.equal(reply.status, 400);
      assert.equal(reply.body?.code, "bot-check-failed");
      assert.equal(stub.calls, 0);
      await running.close();
    });

    it("IDN-T-5 IDN-AC-1.5 IDN-F-5 checks the bot token before the input and before anything is stored", async () => {
      const stub = botCheckStub(false);
      const running = await startIdentity(stack, {
        env: captcha,
        botCheck: stub,
      });
      const reply = await running.post(
        "/register",
        registration(address(), { name: "", botToken: "t" }),
      );
      assert.equal(reply.body?.code, "bot-check-failed");
      await running.close();
    });
  },
);
