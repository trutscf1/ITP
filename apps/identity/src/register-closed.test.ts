// Acceptance tests of a closed registration (IDN-T-7, gam-ai-knowledge/concepts/identity.md §17).
//  Needs TEST_DATABASE_URL and TEST_REDIS_URL; skipped without them (gam-ai-knowledge/concepts/identity.md §17).
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { skip } from "./test-support/database.ts";
import {
  address,
  confirmationToken,
  password,
  registration,
  type Stack,
  startIdentity,
  startStack,
} from "./test-support/harness.ts";

const _accepted = { status: "check-mailbox" };

describe(
  "IDN-T-7 IDN-AC-1.7 IDN-F-30 IDN-E-8 registration closed",
  { skip },
  () => {
    let stack: Stack;
    before(async () => {
      stack = await startStack();
    });
    after(async () => {
      await stack?.stop();
    });

    it("IDN-T-7 IDN-AC-1.7 refuses a registration with 403 registration-closed while a confirmed account still logs in", async () => {
      const email = address();
      const open = await startIdentity(stack);
      await open.post("/register", registration(email));
      const link = confirmationToken(stack.smtp.to(email)[0]?.text ?? "");
      await open.get(`/confirm?token=${link}`);
      await open.close();

      const closed = await startIdentity(stack, {
        env: { REGISTRATION_ENABLED: "false" },
      });
      const refused = await closed.post("/register", registration(address()));
      assert.equal(refused.status, 403);
      assert.deepEqual(refused.body, {
        code: "registration-closed",
        message: "Registration is closed.",
      });
      const login = await closed.post("/login", { email, password });
      assert.equal(login.status, 200);
      await closed.close();
    });

    it("IDN-T-7 IDN-AC-1.7 refuses even an invalid body with registration-closed and stores nothing", async () => {
      const email = address();
      const invalid = registration(email, { name: "", password: "x" });
      // The control: with the registration open, the same body is invalid.
      const open = await startIdentity(stack);
      try {
        const invalidWhenOpen = await open.post("/register", invalid);
        assert.equal(invalidWhenOpen.status, 400);
        assert.equal(invalidWhenOpen.body?.code, "validation-failed");
      } finally {
        await open.close();
      }

      const closed = await startIdentity(stack, {
        env: { REGISTRATION_ENABLED: "false" },
      });
      const refused = await closed.post("/register", invalid);
      assert.equal(refused.status, 403);
      assert.equal(refused.body?.code, "registration-closed");
      const stored = await stack.database.query(
        "SELECT 1 FROM auth_users WHERE email = $1",
        [email],
      );
      assert.equal(stored.length, 0);
      await closed.close();
    });
  },
);
