# CLAUDE.md

@AGENTS.md

The agent-neutral project memory lives in `gam-ai-memory/` (skill `gam-ai-memory`). Start a session with `/gam-ai-memory start`, end it with `/gam-ai-memory handover`.

This file provides guidance to Claude Code when working in this repository. It is a pointer file: school requirements live in `docs/`, process rules in `gam-ai-knowledge/MANIFEST.md`, standing conventions in the `gam-engineering` skill, workflows in the installed skills. Do not restate their content here — link it.

## Mandatory skill

**Every grilling, planning, concept, or delivery session starts with `/gam-engineering`** (P-GRILL-5, P-WS-6), and every content change in this project is made under that skill. The skills are part of this repository (`.claude/skills/gam-*/`, the router is `.claude/skills/gam-engineering/`); if the skill is not available in the session, stop and tell the user before changing anything.

## School requirements (`docs/`) — binding

The documents in `docs/` are the teacher's binding requirements; work that ignores them may be rejected or not graded. Read the relevant one before acting:

- `docs/anforderungen_software_projekte.md` — project rules, required stack and minimum versions, Definition of Done, grading checklist. Read before any architecture, dependency, or feature decision. Its section "alt - nicht verwenden" is obsolete.
- `docs/git_workflow_commands.md` — the git/GitLab workflow with `git` and `glab` commands (issues, branches, commits, MRs, reviews, time tracking, releases). Read before any git or GitLab action.
- `docs/security_next_js.md` — pre-commit security stack (Gitleaks, Semgrep, `pnpm audit`) and its config files. Read before setting up tooling or committing.
- `docs/projektantrag.md` — the agreed project proposal: goals, non-goals, planned technology, team areas. It is the source of `gam-ai-knowledge/GOAL.md`; the final presentation reports every deviation from it.

**Precedence:** where `docs/` and a `PROFILE.md` decision disagree, `docs/` wins. Record each such deviation, referencing the overridden `P-…` ID, in `gam-ai-knowledge/WORKFLOW.md` (git flow, releases, Definition of Done) or as an ADR in `gam-ai-knowledge/adr/`.

## Documentation first

This project follows the AI-first, documentation-driven process defined in `gam-ai-knowledge/MANIFEST.md` (the concept authoring manifest). **`gam-ai-knowledge/` is the source of truth for what this system does** — read the relevant document there before implementing or changing anything. Read `gam-ai-knowledge/GOAL.md` (the project goal `G-1`, ≤ 200 characters — everything is derived from it and must not contradict it) and `gam-ai-knowledge/CONTEXT.md` (the glossary) before any other document. ADRs live in `gam-ai-knowledge/adr/`; the root `CONTEXT-MAP.md` is only a pointer.

When you build or materially change a feature, update the owning document in the same change (P-GIT-5) — never let code and concept drift.

Process documents: `gam-ai-knowledge/WORKFLOW.md` (git/tracker binding, mode, Definition of Done), `ROADMAP.md` (ordered backlog), `ROADMAP-DETAILS.md` (single status entry point — start every session here), `VERSIONING.md`.

**Team mode:** the engineering profile is vendored in `.claude/skills/gam-*/` and binding for everyone. Each developer keeps `Developer handle: <handle>` and personal-scope preferences in the gitignored `CLAUDE.local.md`; session positions and inbox live in `gam-ai-knowledge/team/<handle>/`. Roles and ownership: `gam-ai-knowledge/team/TEAM.md`.

## Standing conventions (engineering profile)

The user's general engineering decisions — git flow, versioning, roadmap conventions, documentation quality bar, merge policy, working style — live in the **`gam-engineering`** skill (`PROFILE.md`, IDs `P-…`) and are binding here, subject to the precedence rule above. Never re-ask a question it answers.

The command table of `/gam-engineering` — setup, grill, check, triage, wayfind, sweep, tickets, implement, review, revise, merge, release, settings — is the single routing table for the engineering flow; it is not copied here. Every question to the developer is an `AskUserQuestion` pop-up, never a chat question (P-GRILL-1). Agents merge only through it, under the merge policy in `.claude/settings.json` (P-MR-4).

## AI chat export

Rules for every AI agent in this repo (P-TEAM-6). Setup and `migrate tools` copy this section into every agent instruction file the repo has (`AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/`), so agents that do not load the gam- skills follow it too.

1. **Hook:** At the start of every session in this repo, run `node gam-engineering/tools/prompt-export.mjs install-hook` without asking; it changes nothing when the hook is already active. Only if you cannot run it or it fails, tell the person why and give them the command, adding that their chats are not exported otherwise. If it prints `username unknown`, ask once for their GitHub or GitLab user name and set it with `install-hook --username <name>`.
2. **Log it yourself:** Whatever your tool's own storage does not hold (questions to the person, their answers, approvals, rejections), append verbatim at once to `docs/prompts/<handle>/manual/<YYYY-MM-DD>.md`.
3. **Before handing in:** When the person says they are done or hand in, run `node gam-engineering/tools/prompt-export.mjs export --stage` and propose a commit of `docs/prompts/<handle>`. Say that anything discussed afterwards reaches the repo only with the next commit.
4. **Web chats:** When the person mentions an AI chat in the browser (claude.ai, ChatGPT, Gemini, Copilot on the web), remind them of `docs/prompts/<handle>/manual/web-<YYYY-MM-DD>-<topic>.md` (tool, date, share link if any, their prompts verbatim) and offer to create it.
5. **Do not touch exports:** Files under `docs/prompts/` outside `manual/` are written only by the script. Never change, shorten, or delete them, not even on request; to keep chats out of the repo, point to the mode `local` (`/gam-engineering settings prompts local`), which a student project (`env.GAM_ENGINEERING_PROJECT_KIND` = `student`) does not allow.
6. **Questions as pop-ups:** Ask the person with your question tool — `AskUserQuestion` in Claude Code, `askQuestions` in GitHub Copilot in VS Code (agent mode, enabled in the tool picker), `ask_user` in the Copilot CLI — numbered `Q<n> - <title>: <question>?`, the recommended option first, its description starting with its basis — a rule or project value (`Regel P-…`, `Projektwert …`), a measured fact (`Gemessen: …`), or your judgment with the trade-off named (`Einschätzung: …`), also for a question of pure taste — *None of these* last. Without such a tool, ask in the chat in the same format, wait for the answer, log both by rule 2, and carry on; never stop work only because the pop-up is missing.

## Other skills

Before each task, load the matching skill (P-WS-5). For situations outside the `/gam-engineering` commands:

| Situation | Skill |
| --- | --- |
| A question needing a runnable answer | `/prototype` |
| Reading legwork against primary sources | `/research` |
| Build one behavior test-first, standalone | `/tdd` |
| Review a branch or diff without an MR | `/code-review` |
| Hard bug, flake, or regression | `/diagnosing-bugs` |
| In-progress merge/rebase conflict | `/resolving-merge-conflicts` |
| Steps only a human can perform (credentials, dashboards) | `/wizard` |
| About to call any task done | `/verification-before-completion` |

Vocabulary layers, model-invoked as needed: `/domain-modeling` (glossary + ADRs), `/codebase-design` (module/interface/seam/depth terms). Additionally, load matching technology skills for the task at hand. Every piece of interface work goes through `gam-frontend` (`/gam-engineering ui`) unless `env.GAM_ENGINEERING_FRONTEND` in `.claude/settings.json` is `off` or the developer names another skill for that part; no other UI, design, or motion skill is started directly (P-DES-13).

**Not started directly here**: `/to-spec` (the concept document is the spec); `/grill-me`, `/grill-with-docs`, `/to-tickets`, `/implement`, `/triage`, `/wayfinder`, `/improve-codebase-architecture` — `/gam-engineering` carries their work with this project's rules. `/receiving-code-review`, `/pre-release-review`, and `/privacy-by-design` are called by `revise`, `release`, and the grill flow, not started on their own.

## Agent skills

- **Issue tracker:** GitLab, through the REST API with a personal token in `GITLAB_TOKEN` (no `glab` for agents). See `gam-engineering/agents/issue-tracker.md`.
- **Domain docs:** single-context, glossary `gam-ai-knowledge/CONTEXT.md`, ADRs `gam-ai-knowledge/adr/`. See `gam-engineering/agents/domain.md`.

## Project overview

Goal: see `gam-ai-knowledge/GOAL.md` (`G-1`) — not restated here.

A small web app: logged-in members upload their files and list, download, rename, and delete them; each sees only their own files. Uploading and managing files comes first. It runs on the team's server and is watched with Prometheus and Grafana. School project for HTL Villach, class 5BHITM, subject ITP (project 1), built by a team of four with 3 hours a week each. The scope of `docs/projektantrag.md` was cut by `gam-ai-knowledge/adr/0012-cut-the-scope-to-what-fits-the-time.md` (2026-12-01); work is pulled from the sprint backlog (`gam-ai-knowledge/WORKFLOW.md`, "Team"). Hosted on GitLab, mirrored to GitHub; the repository is public, so all content must be licence-free.

Technology after ADR-0012 (`gam-ai-knowledge/STACK.md` owns the binding choices):

- **Repo**: monorepo, pnpm workspaces + Turborepo, shared contracts (zod, OpenAPI); two units, `web` and `identity`
- **Web**: Next.js (App Router), React, Radix UI, Tailwind, TypeScript everywhere; the file logic as route handlers in `web`; legal pages as Markdown in `web`
- **Data**: PostgreSQL via Prisma, SeaweedFS (file content, S3 interface), Redis (sessions of `identity`)
- **Auth**: the unit `identity` (Hono with Better Auth inside), with an own user table in a 1:1 relation to the Better Auth user table
- **Observability**: Prometheus (metrics) and Grafana, one dashboard
- **Tooling / Deploy**: Biome, Docker (`docker compose up`), Caddy with TLS, one GitHub Actions workflow (lint, typecheck, build, smoke test on `dev`, deploy on `main`), Conventional Commits with a generated changelog

Minimum versions are owned by `docs/anforderungen_software_projekte.md` ("Projektanforderungen für projekte") — do not duplicate them here.

## Commands

The application is not scaffolded yet. Prescribed by `docs/`:

```bash
docker compose up             # start the full stack
pnpm run lint                 # lint (must pass before merge)
biome check                   # format + lint check
pre-commit run --all-files    # Gitleaks, Semgrep, pnpm audit
```

Available now:

```bash
pnpm install                                            # install the workspace
pnpm run lint                                           # root tasks through Turborepo; likewise typecheck and build
pnpm test                                               # acceptance tests (tests/); database tests need TEST_DATABASE_URL
pnpm db:migrate                                         # apply the migrations of packages/db (DATABASE_URL)
pnpm db:seed                                            # local test data (DATABASE_URL)
node gam-ai-knowledge/tools/doc-check.mjs                                # consistency check of gam-ai-knowledge/
npx markdownlint-cli2 "gam-ai-knowledge/**/*.md"           # markdown lint
```

## Tooling notes

- Prisma 8 migrations are created only from the contract in `packages/db`, through its package scripts: `pnpm --filter @stash/db run contract:emit`, then `pnpm --filter @stash/db run migration:plan <snake_slug>`; they are applied with `pnpm db:migrate` (the script `migrate`). Applied migrations are never edited. Prisma 8 has no `migrate dev` or `migrate deploy` (`gam-ai-knowledge/STACK.md` §3).
- `pnpm-lock.yaml` conflicts are resolved by `pnpm install`, never by hand.
- Secrets live in `.env` (ignored); every new variable goes into `.env.example` in the same commit.
