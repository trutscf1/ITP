import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import lint from "@commitlint/lint";
import load from "@commitlint/load";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

async function check(message: string): Promise<boolean> {
  const config = await load({}, { cwd: root });
  const result = await lint(message, config.rules, {
    plugins: config.plugins,
    parserOpts: config.parserPreset?.parserOpts as Record<string, unknown>,
    ignores: config.ignores,
    defaultIgnores: config.defaultIgnores,
  });
  return result.valid;
}

// Example 4 of gam-ai-knowledge/concepts/scaffolding.md §9 and WORKFLOW.md "Commit messages".
describe("SCF-AC-6.1 Commit check", () => {
  it("SCF-AC-6.1 accepts a feature with unit scope, requirement ID, and issue footer", async () => {
    assert.equal(
      await check("feat(identity): add health endpoint [SCF-F-5]\n\nRefs: #14"),
      true,
    );
  });

  it("SCF-AC-6.1 accepts a breaking change with its footer", async () => {
    assert.equal(
      await check(
        "fix(web)!: rename status route [SCF-F-8]\n\nBREAKING CHANGE: status page moved to /status",
      ),
      true,
    );
  });

  it("SCF-AC-6.1 accepts a chore without a requirement as [no-req]", async () => {
    assert.equal(
      await check("chore(deps): update dependencies [no-req]"),
      true,
    );
  });

  it("SCF-AC-6.1 rejects a message without a type", async () => {
    assert.equal(await check("Added health endpoint"), false);
  });

  it("SCF-AC-6.1 rejects a scope that is not a unit, package, deps, ci, or repo", async () => {
    assert.equal(
      await check("feat(backend): add health endpoint [SCF-F-5]"),
      false,
    );
  });

  it("SCF-AC-6.1 rejects the scopes of the units removed by the scope cut (#184)", async () => {
    for (const scope of ["storage", "worker", "cms"]) {
      assert.equal(
        await check(`feat(${scope}): add health endpoint [SCF-F-5]`),
        false,
        scope,
      );
    }
  });

  it("SCF-AC-6.1 rejects a subject without a requirement ID or [no-req]", async () => {
    assert.equal(await check("feat(identity): add health endpoint"), false);
  });

  it("SCF-AC-6.1 rejects a subject that starts with a capital letter", async () => {
    assert.equal(
      await check("feat(identity): Add health endpoint [SCF-F-5]"),
      false,
    );
  });
});

describe("SCF-AC-6.1 Breaking changes", () => {
  it("SCF-AC-6.1 rejects a breaking change marker without its BREAKING CHANGE footer", async () => {
    assert.equal(
      await check("fix(web)!: rename status route [SCF-F-8]"),
      false,
    );
  });

  it("SCF-AC-6.1 accepts a commit without scope when no single scope fits", async () => {
    assert.equal(await check("ci: add a job [SCF-F-15]"), true);
  });
});

// The three commits on dev from before the workflow, WORKFLOW.md "Commit messages".
describe("SCF-AC-6.1 Commits from before the workflow", () => {
  it("SCF-AC-6.1 accepts exactly the three messages from before the workflow", async () => {
    for (const message of [
      "setup",
      "feat: added prisma",
      "added mongoDB to docker stack",
    ]) {
      assert.equal(await check(`${message}\n`), true, message);
    }
  });

  it("SCF-AC-6.1 accepts the one message that was merged through !77 before its review was resolved", async () => {
    assert.equal(
      await check(
        "test(observability): prove the start entry and heartbeat of cms in the started stack [OBS-AC-1.1] [OBS-T-1]\n",
      ),
      true,
    );
    assert.equal(
      await check("test(observability): prove something else [OBS-AC-1.1]\n"),
      false,
    );
  });

  it("SCF-AC-6.1 still rejects a new message that only resembles them", async () => {
    assert.equal(await check("setup the stack"), false);
    assert.equal(await check("feat: added prisma\n\nRefs: #41"), false);
  });
});
