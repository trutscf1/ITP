// Acceptance tests of IDN-US-1 slice 1 over HTTP (gam-ai-knowledge/concepts/identity.md §17):
// IDN-T-1, IDN-T-2, IDN-T-3, IDN-T-6. They need TEST_DATABASE_URL and
// TEST_REDIS_URL and are skipped without them.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { registrationInputSchema } from "@stash/contracts";
import { skip } from "./test-support/database.ts";
import {
  address,
  confirmationToken,
  connectionFrom,
  password,
  proxyAddress,
  type Running,
  randomIp,
  registration,
  type Stack,
  startIdentity,
  startStack,
} from "./test-support/harness.ts";

const _accepted = { status: "check-mailbox" };

const accepted = { status: "check-mailbox" };

describe("IDN-US-1 register by e-mail", { skip }, () => {
  let stack: Stack;
  let running: Running;

  before(async () => {
    stack = await startStack();
    running = await startIdentity(stack);
  });
  after(async () => {
    await running?.close();
    await stack?.stop();
  });

  const count = async (table: string) =>
    Number(
      (
        await stack.database.query<{ n: string }>(
          `SELECT count(*) AS n FROM ${table}`,
        )
      )[0]?.n,
    );

  describe("IDN-T-1 IDN-AC-1.1 IDN-F-1 IDN-E-1 same rules on both sides", () => {
    const invalid: [string, Record<string, unknown>][] = [
      ["an empty name", { name: "   " }],
      ["a name of 101 characters", { name: "a".repeat(101) }],
      ["the address ada@example", { email: "ada@example" }],
    ];
    for (const [title, change] of invalid) {
      it(`IDN-T-1 IDN-AC-1.1 refuses ${title} in M3 and with 400 validation-failed, storing nothing`, async () => {
        const body = registration(address(), change);
        assert.equal(registrationInputSchema.safeParse(body).success, false);
        const before = await count("auth_users");
        const mails = stack.smtp.mails.length;
        const reply = await running.post("/register", body);
        assert.equal(reply.status, 400);
        assert.deepEqual(reply.body, {
          code: "validation-failed",
          message: "The request body is not valid.",
        });
        assert.equal(await count("auth_users"), before);
        assert.equal(stack.smtp.mails.length, mails);
      });
    }

    it("IDN-T-1 IDN-AC-1.1 refuses a body that is not JSON and one that is not an object", async () => {
      for (const body of ["{not json", "[]", "null"]) {
        const response = await running.identity.app.request(
          "/register",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-forwarded-for": randomIp(),
            },
            body,
          },
          connectionFrom(proxyAddress),
        );
        assert.equal(response.status, 400, body);
        assert.equal(
          ((await response.json()) as { code: string }).code,
          "validation-failed",
        );
      }
    });
  });

  describe("IDN-T-2 IDN-AC-1.2 IDN-F-2 password rules", () => {
    const refused = [
      "kurz123",
      "password1234",
      "Password1234",
      "a".repeat(129),
    ];
    const allowed = [
      "meinkatzenbaum",
      "Katzenbaum42x",
      "dreiblauewolkenziehen",
      "Drei-blaue-Wolken-7",
    ];
    for (const value of refused) {
      it(`IDN-T-2 IDN-AC-1.2 answers 400 for the password of ${value.length} characters starting ${value.slice(0, 6)}`, async () => {
        const reply = await running.post(
          "/register",
          registration(address(), { password: value }),
        );
        assert.equal(reply.status, 400);
        assert.equal(reply.body?.code, "validation-failed");
      });
    }
    for (const value of allowed) {
      it(`IDN-T-2 IDN-AC-1.2 answers 202 for the password ${value}`, async () => {
        const reply = await running.post(
          "/register",
          registration(address(), { password: value }),
        );
        assert.equal(reply.status, 202);
        assert.deepEqual(reply.body, accepted);
      });
    }
  });

  describe("IDN-T-3 IDN-AC-1.3 IDN-F-3 IDN-NF-1 IDN-NF-4 only a hash is stored", () => {
    it("IDN-T-3 IDN-AC-1.3 stores an Argon2id hash with the parameters of STACK.md, never the password, and logs neither password nor token", async () => {
      const email = address();
      const reply = await running.post("/register", registration(email));
      assert.equal(reply.status, 202);
      const token = confirmationToken(stack.smtp.to(email)[0]?.text ?? "");

      const rows = await stack.database.query<{
        password: string;
        provider_id: string;
      }>(
        `SELECT a.password, a.provider_id FROM auth_accounts a
         JOIN auth_users u ON u.id = a.user_id WHERE u.email = $1`,
        [email],
      );
      assert.equal(rows.length, 1);
      assert.equal(rows[0]?.provider_id, "credential");
      assert.match(
        rows[0]?.password ?? "",
        /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/,
      );

      const everything = JSON.stringify([
        await stack.database.query("SELECT * FROM auth_users"),
        await stack.database.query("SELECT * FROM auth_accounts"),
        await stack.database.query("SELECT * FROM auth_verifications"),
      ]);
      assert.equal(everything.includes(password), false);
      assert.equal(JSON.stringify(reply.body).includes(password), false);
      const log = running.logs.join("\n");
      assert.equal(log.includes(password), false);
      assert.equal(log.includes(token), false);
      assert.equal(log.includes(rows[0]?.password ?? "x"), false);
    });

    it("IDN-NF-1 IDN-F-32 keeps only name, address, confirmation state, and time stamps, and one users row", async () => {
      const email = address();
      await running.post("/register", registration(email, { name: "Grace" }));
      const users = await stack.database.query<Record<string, unknown>>(
        "SELECT * FROM auth_users WHERE email = $1",
        [email],
      );
      assert.deepEqual(Object.keys(users[0] ?? {}).sort(), [
        "created_at",
        "email",
        "email_verified",
        "id",
        "image",
        "name",
        "updated_at",
      ]);
      assert.equal(users[0]?.name, "Grace");
      assert.equal(users[0]?.email_verified, false);
      assert.equal(users[0]?.image, null);
      const own = await stack.database.query(
        "SELECT 1 FROM users WHERE auth_user_id = $1",
        [users[0]?.id],
      );
      assert.equal(own.length, 1);
    });
  });

  describe("IDN-T-6 IDN-AC-1.6 IDN-F-6 no account disclosure", () => {
    it("IDN-T-6 IDN-AC-1.6 answers 202 check-mailbox for a new, an unconfirmed, and a confirmed address, with the e-mails of example 2", async () => {
      const ada = address("ada");
      const bob = address("bob");

      // bob has a confirmed account.
      assert.equal(
        (await running.post("/register", registration(bob))).status,
        202,
      );
      const bobLink = confirmationToken(stack.smtp.to(bob)[0]?.text ?? "");
      assert.equal(
        (await running.get(`/confirm?token=${bobLink}`)).status,
        303,
      );
      const bobBefore = await stack.database.query(
        "SELECT * FROM auth_accounts a JOIN auth_users u ON u.id = a.user_id WHERE u.email = $1",
        [bob],
      );

      // ada is new.
      const first = await running.post(
        "/register",
        registration(ada, { name: "Ada" }),
      );
      assert.equal(first.status, 202);
      assert.deepEqual(first.body, accepted);
      assert.equal(stack.smtp.to(ada).length, 1);
      assert.match(
        stack.smtp.to(ada)[0]?.subject ?? "",
        /Bestätige deine E-Mail-Adresse für stash/,
      );
      const oldLink = confirmationToken(stack.smtp.to(ada)[0]?.text ?? "");
      const firstHash = (
        await stack.database.query<{ password: string }>(
          "SELECT a.password FROM auth_accounts a JOIN auth_users u ON u.id = a.user_id WHERE u.email = $1",
          [ada],
        )
      )[0]?.password;

      // ada registers again while unconfirmed: name and hash replaced, new link, old one invalid.
      const second = await running.post(
        "/register",
        registration(ada, { name: "Ada Lovelace" }),
      );
      assert.equal(second.status, 202);
      assert.deepEqual(second.body, accepted);
      assert.equal(stack.smtp.to(ada).length, 2);
      const row = (
        await stack.database.query<{
          name: string;
          password: string;
          n: string;
        }>(
          `SELECT u.name, a.password,
             (SELECT count(*) FROM auth_users WHERE email = $1) AS n
           FROM auth_accounts a JOIN auth_users u ON u.id = a.user_id WHERE u.email = $1`,
          [ada],
        )
      )[0];
      assert.equal(row?.n, "1");
      assert.equal(row?.name, "Ada Lovelace");
      assert.notEqual(row?.password, firstHash);
      const stale = await running.get(`/confirm?token=${oldLink}`);
      assert.equal(stale.headers.get("location"), "/link-invalid?kind=confirm");
      const newLink = confirmationToken(stack.smtp.to(ada)[1]?.text ?? "");
      assert.equal(
        (await running.get(`/confirm?token=${newLink}`)).headers.get(
          "location",
        ),
        "/login?confirmed=1",
      );

      // bob registers again: same answer, nothing changed, a notice without a link.
      const third = await running.post(
        "/register",
        registration(bob, { name: "Mallory" }),
      );
      assert.equal(third.status, 202);
      assert.deepEqual(third.body, accepted);
      const bobAfter = await stack.database.query(
        "SELECT * FROM auth_accounts a JOIN auth_users u ON u.id = a.user_id WHERE u.email = $1",
        [bob],
      );
      assert.deepEqual(bobAfter, bobBefore);
      const notice = stack.smtp.to(bob)[1];
      assert.match(
        notice?.subject ?? "",
        /Jemand wollte sich mit deiner Adresse registrieren/,
      );
      assert.doesNotMatch(notice?.text ?? "", /https?:\/\//);
      assert.equal(stack.smtp.to(bob).length, 2);
    });

    it("IDN-T-6 IDN-AC-1.6 answers an address that differs only in case like the same address", async () => {
      const email = address("case");
      await running.post("/register", registration(email));
      const again = await running.post(
        "/register",
        registration(email.toUpperCase()),
      );
      assert.equal(again.status, 202);
      assert.equal(
        Number(
          (
            await stack.database.query<{ n: string }>(
              "SELECT count(*) AS n FROM auth_users WHERE email = $1",
              [email],
            )
          )[0]?.n,
        ),
        1,
      );
    });
  });
});
