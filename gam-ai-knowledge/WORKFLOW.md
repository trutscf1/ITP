---
doc: workflow
format: gam-ai-knowledge/1
title: Workflow
audience: [developer, reviewer, agent]
---
# Workflow

How work moves through this repo — branches, labels, merge requests, the Definition of Done, releases — for every developer and reviewer, and for agents before they open a branch or an MR. The general rules come from the engineering profile (IDs in parentheses); this file records only the values specific to this project and binds them to the school requirements in `docs/`. Commands for every step live in `docs/git_workflow_commands.md` (section numbers below); they are not repeated here. Current status lives in [ROADMAP-DETAILS.md](ROADMAP-DETAILS.md).

## Mode

- **Mode:** team (P-TEAM-1…5, [ADR-0003](adr/0003-switch-to-team-mode.md)); team roster and roles in `team/TEAM.md`
- **Git host / tracker:** GitLab — `htl-villach/it/classes/5bhitm-2026/itp/waent/project1/SJ26_27_5BHITM_ITP_trutscf1_project1`. People use `glab` as in `docs/git_workflow_commands.md`; agents use the REST API (`gam-engineering/agents/issue-tracker.md`). Mirror to GitHub with **all branches**; the GitHub user `gamgamstyle` gets the Reporter role (§18).
- **Time tracking:** on for humans (P-TIME-1; school requirement, see "Time tracking")
- **Host tier:** GitLab Premium/Ultimate, project in a group — determined by the agent's tier check on 2026-10-06 (the group epics API answers), not assumed, and re-checked before every `tickets` publish (P-TRK-4). Features are meant to be group epics with the story issues as native child items. The agent's project token may not create group epics, so the feature issues #87–#100 were created as project issues labelled `type::epic` (formerly `type::feature`), with a related-issue link from every story; a member with rights on the group promotes them with the `/promote` quick action.
- **Merge policy:** the keys `env.GAM_ENGINEERING_MERGE`, `env.GAM_ENGINEERING_APPROVALS`, and `env.GAM_ENGINEERING_RELEASE_MERGE` in `.claude/settings.json` (P-MR-4…6). The values live only there; they are not copied into this file. Show or change them with `/gam-engineering settings`.

## Team

Four developers (`team/TEAM.md`). Since [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) (2026-12-01) nobody owns an area or a feature, and work is **pulled**, not assigned:

1. **Sprint backlog.** The issues of the current sprint milestone, in the order of the milestone table in [ROADMAP.md](ROADMAP.md) ("Milestones"). Issues are not assigned in advance.
2. **Pull.** Whoever is free takes the top issue of the sprint backlog that is `status::ready` or `status::backlog` **and has no assignee**, assigns it to themselves **before** any work on it (no branch, no commit, no agent run before that), and moves it to *In Progress*. Just before assigning, reload the issue: if someone else was faster, take the next one. From that moment the issue has its assignee, as the school requires for every story.
3. **Assigned means taken.** An issue with an assignee belongs to that person alone until it is closed. Nobody else works on it: no branch, no commit, no push to its branch, no MR, no agent run for it, and no change of its labels, milestone, or description. Reviewing its MR and commenting on the issue stay allowed. To take an issue over, ask its assignee; the assignee (or, when the assignee cannot be reached for a week, the team at the sprint review) changes the assignment, and only then does the new person start. Whoever stops working on an issue removes their assignment and puts the issue back to `status::ready` with a note on how far it came. This applies to people and to their AI agents alike.
4. **WIP limit.** The board column *In Progress* holds at most **4** issues for the whole team (board limit on GitLab). When it is full, nobody starts a new issue; finish, review, or help instead. An own MR in review does not count; reviewing someone else's MR comes before pulling the next issue.
5. **Nothing waits for `schauby1`.** `schauby1` works without an AI agent. Issues that other issues build on carry the label `path::critical`; `schauby1` takes only issues without it. Everyone else takes `path::critical` issues first.
6. **Done means visible.** The sprint is done when its release is on `main`, deployed, and the demo of the milestone works in the user interface on the live server (`ROADMAP.md`, exit criteria).

Paths are shared: a change in any unit is made on the issue's own branch and reviewed in its MR; the former tracks of `concepts/scaffolding.md` §16 are history.

## Branches (P-GIT-1…3)

| Branch | Purpose | Protection |
| --- | --- | --- |
| `main` | Tested releases only; merged from `dev` for a release. The pipeline deploys automatically when `main` is updated. | Protected: push access for no one |
| `dev` | Integration branch and default branch; never deleted | Protected: push access for no one, no squash merge |
| `feature/<issue-id>-<slug>`, `fix/<issue-id>-<slug>` | Work branches, created from the issue and from the latest `dev` (§4.1); **kept after merge** (deviation below) | — |
| `concept/<feature>` | Concept authoring; tracked by a `type::concept` issue, and its MR references it with `Closes #<id>`; kept after merge | — |
| `chore/<slug>` | Repo configuration without behavior change (e.g. merge settings); no issue needed; kept after merge | — |

Branch names are lowercase with hyphens and without umlauts. Project settings (§2.3): default branch `dev`, merge method `merge`, squash `never`, "delete source branch" off.

## Commit messages (P-GIT-4)

[Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```text
<type>(<scope>): <imperative description> [<requirement-id>]

<optional body>

Refs: #<issue>
```

- Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `style`, `build`, `ci`, `chore`, `revert`.
- Scopes: a unit (`web`, `identity`), a shared package (`contracts`, `ui`, `config`, `db`), `deps`, `ci`, `repo`. The scope may be left out when no single one fits (for example `ci: …` for a change to the pipeline itself). The scopes `storage`, `worker`, and `cms` of the removed units are no longer allowed (#184).
- Requirement ID per P-GIT-4; `[no-req]` for pure chores.
- Breaking change: `!` after the scope and a `BREAKING CHANGE: <what>` footer.
- Description in English, lowercase start, about 50 characters, understandable without looking the ID up.
- Checked by commitlint (`commitlint.config.ts`) in the commit-msg hook and again in CI (job `commit-messages`). The hook is active after `pre-commit install` in each clone. Examples: `gam-ai-knowledge/concepts/scaffolding.md` §10, example 4.
- Exception: the three commits on `dev` from before the workflow (`a8c6590ad` "setup", `3ea2a4675` "feat: added prisma", `231f5773e` "added mongoDB to docker stack") cannot be rewritten, so `commitlint.config.ts` lets exactly these messages pass. Without it, the job `commit-messages` of every release MR `dev` → `main` fails (review of !36).
- Exception: the release commit of a version, `release: v<MAJOR>.<MINOR>.<PATCH>` (§15.2), has no type of the list and no requirement ID by design; `commitlint.config.ts` lets exactly this pattern pass. Without it, the tag pipeline job `commit-messages` fails (tag `v0.2.0`, pipeline of 2026-11-30).
- Exception: commit `e48fa5739` `test(observability): prove the start entry and heartbeat of cms in the started stack [OBS-AC-1.1] [OBS-T-1]` carries a scope that is not in the list above. It reached `feature/78-headless-cms` through !77 (merge `c4308b50c`) before the review of !77 was resolved. By decision of the developer (trutscf1) there is no history rewrite; `commitlint.config.ts` lets exactly this message pass (`mergedBeforeReview`). Every other message is still checked.
- Exception: two commits of !69 (`340f895c6` `test(observability): add the pipeline job rule-test …` and `1f4cf5d33` `ci(observability): run the rule test …`) use the scope `observability` and two requirement IDs. They are not rewritten (no force-push and no history rewrite, by decision of the developer `trutscf1`), so `commitlint.config.ts` lets exactly these two messages pass, and the job `commit-messages` stays green. Every other message is still checked.
- Exception: three commits of !74 (`3180f4933`, `9798f2c3c`, `fdf7b603d`) have a header of 125 to 131 characters, over the limit of 120. They are pushed and not rewritten, so `commitlint.config.ts` lets exactly these messages pass (`longHeaders`); every later header is checked.

## Changelog

`CHANGELOG.md` follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/). Feature MRs do not edit it. In the release MR, `pnpm run changelog:draft` generates a draft for the new version from the commits since the last tag (`feat` → Added, `fix` → Fixed, breaking changes → Changed; other types omitted); the release MR author rewrites the entries for readers and uses `Deprecated`, `Removed`, `Security` where they fit. Example: `gam-ai-knowledge/concepts/scaffolding.md` §10, example 5.

## CI/CD

One GitHub Actions workflow on the GitHub mirror ([ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md), issue #186): every push runs `pnpm install`, `pnpm run lint`, `pnpm run typecheck`, and the build; a push to `dev` also runs the smoke test (log in, upload, download, #187) against the stack started with `docker compose up`; a push to `main` also deploys the stack to the team's server (#43). Secrets of the deployment live only in the GitHub repository secrets. The GitLab CI pipeline (`.gitlab-ci.yml`) is removed with #186; GitLab stays the home of issues, merge requests, and reviews. Checks before a merge into `dev` run locally through the pre-commit hooks and `pnpm run lint`.

The gam checks of `gam-engineering/pipeline.json` run locally with `node gam-engineering/local-pipeline.mjs`; they are no longer part of a host pipeline.

## Deviations from the profile

Where `docs/` and a profile decision disagree, `docs/` wins.

| Overrides | Rule here | Reason |
| --- | --- | --- |
| P-GIT-2 (work branches are deleted after merge) | Feature, fix, concept, and chore branches are **never deleted** after merge. | School requirement (`docs/anforderungen_software_projekte.md` §2, §5): the per-branch history is graded. |
| P-GIT-2 (`concept/…` branches need no issue) | Every `concept/…` branch has a `type::concept` issue. | School requirement: every change starts with an issue (§3). |
| P-GIT-8 (no AI attribution by default) | Commits carry the `Co-Authored-By` trailer; MR descriptions carry no *Generated with Claude Code* line. `.claude/settings.json` sets only `attribution.pr` to `""`, so Claude Code keeps its default commit trailer. | Developer decision on 2026-11-10 (Q11, migration MR !52): the project has credited the AI in its commits from the start, and the AI share of the work stays visible. Narrowed to commits on 2026-11-24 (Q359, `migrate tools`): the git history keeps the AI share, MR descriptions stay lean. |
| P-TIME-1 (AI agents never book time) | An agent may post a time entry (`/spend`) for a developer, but only after that developer has confirmed the entry. At the end of each issue the agent proposes duration and activity; the developer answers yes or names another duration; only then does the agent post it. The time is the developer's own working time, never the agent's, and the agent never books on its own initiative. | The school only requires that time is recorded (`docs/anforderungen_software_projekte.md` §6) and does not say who posts it, so `docs/` does not override P-TIME-1; this is a project decision. The developer stays responsible for the entry, and each entry is at most 50 minutes. |
| P-TRK-4 (Premium: the epic is a group epic) | The epics #88 to #100 are issues labelled `type::epic`; their stories link to them by `Part of` and a task list. | The agent's token has no membership in the group, and promoting an issue to a group epic needs one (inbox). They become group epics as soon as someone with group rights promotes them. Decision of 2026-11-10. |
| Issue format of `gam-delivery` `tickets` (weight only, no time estimate) | A story also gets a time estimate (`/estimate`); 1 weight point is 0.75 h (`ROADMAP.md`, "Capacity"). Time is booked per work session (P-TIME-1). | `docs/git_workflow_commands.md` (`/estimate`) and the hours per person that the final presentation must show; `docs/` wins. Decision of 2026-11-10. |

## Deviations from the project proposal

Presented at the final presentation (`docs/anforderungen_software_projekte.md`, "Präsentation").

| Proposal says | Rule here | Reason |
| --- | --- | --- |
| Reverse proxy Traefik ≥ 3.6.10 with Let's Encrypt (HTTP-01), an optional extra requirement of the school (`docs/anforderungen_software_projekte.md`, "Eventuelle Zusatzanforderungen") | Caddy (`caddy:2.11-alpine`) in the local stack and on the server, with its automatic HTTPS from Let's Encrypt (HTTP-01) | One proxy for both: the local stack, the routes of `docker/Caddyfile`, and the session check of the observability dashboards (`forward_auth`, `STACK.md` OBS-C-7) already use Caddy; a second proxy would double the configuration. The school's TLS and routing requirements (§9) are met either way (Q265). |
| Observability through OpenTelemetry with Prometheus, Loki, Tempo, and Grafana | Metrics only: `web` exposes Prometheus metrics, Prometheus collects them, Grafana shows one dashboard. No logs or traces store, no collector | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| ER diagram with Vertabelo (Redgate), `docs/anforderungen_software_projekte.md` | The diagram is Mermaid text in `gam-ai-knowledge/images/er-diagram.mmd`, rendered to a PNG with mermaid-cli. | [ADR-0011](adr/0011-draw-the-er-diagram-in-mermaid.md): no Vertabelo diagram exists; the text is testable against the schema. Risk: the teacher may not accept it; fallback is to redraw it in Vertabelo from the text. |

| Registration and login by e-mail and OAuth2 (GitHub, Google, Microsoft), MFA with TOTP and passkeys | Registration with a confirmation link and login by e-mail and password in `identity`; no external login, no MFA, no password reset | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md); the school lists MFA as optional. |
| Teams with roles, folders with inherited permissions, share links with password and expiry, storage quotas, audit log | Every file belongs to the member who uploaded it and only they see it; no folders, no sharing | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| Chunked upload with resume after a lost connection, deduplication by file hash | Plain upload of whole files into SeaweedFS; no deduplication; no trash | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| Background processing: thumbnails, virus scan, OCR, full-text search | Dropped; no preview, no search | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| Offline mode as an installable web app with sync and conflict handling | Dropped | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| Public landing page, help center, and changelog maintained in a headless CMS (Strapi) | Only the legal pages, as Markdown files in `web`; no CMS | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| PostgreSQL, Redis, BullMQ, MongoDB, CouchDB, object storage | PostgreSQL (Prisma), Redis (sessions of `identity`), SeaweedFS (file content) | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md); the school requires one relational database. |
| Four separate areas, one per person | No fixed areas; work is pulled from the sprint backlog (see "Team") | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md); time is 3 h per week per person. |
| Accessibility modes for screen reader, high contrast, colour blindness, reduced motion; CI with accessibility checks, security scans; load tests | What is built stays; the file page works with the keyboard alone; no further modes, no accessibility checks, end-to-end or load tests in CI | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |
| Distributed architecture with four separate areas | Two units, `web` (pages and file logic) and `identity` | [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) |

## Open deviations from the Definition of Done

Temporary; each row names the issue that ends it, and the row is removed with that issue.

None at present. The deviation from item 17 (database access of `identity` through its own `pg` pool) ended with #167: the lookup of the `users` row and the database probe go through `@stash/db`; only the authentication library keeps its `pg` pool (`STACK.md` IDN-C-1).

## Tracker (P-TRK-1…4)

Every change starts with an issue (§3). Each issue has: description, acceptance criteria, weight, sprint milestone, an assignee from the moment someone takes it ("Team"), exactly one `type::` label, and exactly one `status::` label. Bugs and defects are always recorded as their own issue.

### Labels

| Label | Meaning |
| --- | --- |
| `type::epic` | Epic issue — an issue here, see the deviation from P-TRK-4 — parent of the epic's story issues (`work-items/E<nn>-<feature>/epic.md`, P-DOC-6, P-TRK-4); renamed from `type::feature` on 2026-11-10 |
| `type::story` | User story issue (`US-n`), child of its feature issue; slice issues are children of their story |
| `type::bug` | Defect against an existing requirement |
| `type::concept` | Tracking issue for concept authoring on a `concept/…` branch, one per roadmap feature |
| `type::request` | Raw incoming feature request; enters the concept process via the inbox (`/gam-engineering triage`) |
| `type::documentation` | Documentation work that belongs to no single story (project-specific) |
| `type::technical-improvement` | Technical improvement, refactoring, or tooling that belongs to no story (project-specific); its acceptance criteria stand in the issue without `AC` IDs, and its tests name the issue number |
| `status::backlog` | Not planned for a sprint yet (project-specific; first board column) |
| `status::ready` / `status::in-progress` / `status::review` | Board columns |
| `status::done` | Finished; set at the merge (project-specific; last board column) |
| `status::blocked` | Blocked by an open point; no board column, set by hand (project-specific) |
| `status::needs-triage` / `status::needs-info` / `status::wontfix` | Triage states of raw incoming issues |
| `for::human` | Ready, but cannot be delegated to an agent |
| `path::critical` | Other issues build on this one; `schauby1` does not take it ("Team", [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md)) |
| `priority::high` / `priority::medium` / `priority::low` | Urgency, optional (project-specific) |
| `area::ui` / `area::api` / `area::infrastructure` | Affected part of the system, optional (project-specific) |
| `env::development` / `env::staging` / `env::production` | Deployment context, optional (project-specific) |
| `wayfinder:map`, `wayfinder:research` / `prototype` / `grilling` / `task` | Map and decision tickets of `/gam-engineering wayfind` |

### Board

The GitLab issue board "Kanban" has one column per status label: Backlog, Ready, In Progress, Review, Done. Moving a card changes the `status::` label. The column *In Progress* has the limit 4 ("Team").

### Templates

GitLab — issues: `.gitlab/issue_templates/epic.md`, `.gitlab/issue_templates/user-story.md`, `.gitlab/issue_templates/bug.md`; merge requests: `.gitlab/merge_request_templates/default.md`.

### Issues and weight

No concept issue per feature any more ([ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md)). A story issue carries its acceptance criteria; where a concept document exists, the MR of the story updates it (P-GIT-5). New stories are written as story issues with acceptance criteria in the sprint planning.

Weight is the relative effort on the scale 1, 2, 3, 5, 8 (P-TRK-3). The expected hours are the issue's time estimate. A slice issue is cut so that it fits into one project lesson of 200 minutes; a story that needs more gets several slices.

### Sprints and time budget

- Project time: **3 hours a week per person** on the working Tuesdays, not in school holidays ([ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md)). On a review Tuesday only about half of it is working time.
- One milestone per sprint: `Sprint <n>`. The **sprint review is on the dates in the table** (the Tuesdays set by the team); the milestone ends the **day before**, on the Monday that is also the last merge to `main`.
- The release MR `dev` → `main` is merged by that Monday; feature MRs for the sprint are merged into `dev` before the release MR is opened.
- One sprint = one GitLab milestone = one release `v0.<sprint>.0` (P-VER-2), except the last sprint, whose release is the final release `v1.0.0`, a MAJOR bump that is confirmed as a question (P-VER-2).
- **Only two sprints remain** (replanning of 2026-12-01, `tschudea07`, QA0005–QA0008): Sprint 3 ends on the first Tuesday of January, Sprint 4 on the first Tuesday of February. Sprint 5, Sprint 6, and the milestone `Final` are folded into Sprint 4 and closed on GitLab; the closing tasks (slides, report of deviations, demo script, freeze) are part of Sprint 4.
- Final submission: **2027-02-02** (Tuesday, review of Sprint 4); last merge to `main` on 2027-02-01.
- What each milestone must contain when it ends is defined in [ROADMAP.md](ROADMAP.md), chapter "Milestones", and copied into the description of the GitLab milestone.

| Sprint | Start | Last merge to `main` (milestone due) | Review | Release |
| --- | --- | --- | --- | --- |
| Sprint 1 | 2026-09-30 | 2026-11-02 | 2026-11-03 | `v0.1.0` |
| Sprint 2 | 2026-11-03 | 2026-11-23 | 2026-11-24 | `v0.2.0` |
| Sprint 3 | 2026-11-24 | 2027-01-04 | 2027-01-05 | `v0.3.0` |
| Sprint 4 | 2027-01-05 | 2027-02-01 | 2027-02-02 (submission) | `v1.0.0` |

The review of Sprint 3 on 2027-01-05 falls into the Christmas holidays: the last working Tuesday of Sprint 3 is 2026-12-22, and the demo of Sprint 3 is shown at the first lesson after the holidays, 2027-01-12 (QA0006).

School holidays (assumed: Christmas 2026-12-24 … 2027-01-06, 2026-12-08, semester break 2027-02-08 … 02-13, Easter 2027-03-22 … 03-29) are corrected at sprint planning, because they reduce that sprint's capacity. Capacity and the planned load per person and sprint are in [ROADMAP.md](ROADMAP.md), chapter "Capacity".

### Sprint cycle

Every sprint runs the same four steps ([ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md); replaces the five steps of ADR-0005); the exit criteria of each milestone are in [ROADMAP.md](ROADMAP.md).

1. **Pull.** Whoever is free takes the top issue of the sprint backlog ("Team"); the story issue holds the acceptance criteria.
2. **Build.** One MR per issue; the smoke test and the existing tests stay green. A new test is optional; an existing test that breaks and is not about something in scope is deleted and listed in the MR.
3. **Review** by another person; fixes with `/gam-engineering revise`.
4. **Release and demo.** Release MR by the milestone due date, tag `v0.<sprint>.0`, `CHANGELOG.md`, automatic deployment, status current (P-ROAD-4). At the sprint review the team shows the demo of the milestone on the live server.

There is no concept issue and no regeneration probe any more.

## Merge requests (P-MR-1…6)

- Target: `dev`; `main` only for releases (P-VER-1).
- Title: plain-language summary with the story ID, e.g. `SCF-US-3 Status page: one row per unit`.
- Description (MR template): `Closes #<issue>`, what changes for the user, summary of the implementation, tested functions, consistency-check result, and the Definition of Done check — IDs always with their titles.
- Reviewer: a person other than the author checks the acceptance criteria and the DoD explicitly and leaves a short, content-related comment (§10, P-MR-2).
- Merging: the author never merges their own MR (§11); an agent merges only via `/gam-engineering merge` under the merge policy (P-MR-4). To merge by hand — after *I merge myself*, or without an agent — follow `gam-engineering/tools/MERGING.md` or run `node gam-engineering/tools/merge.mjs`.
- Every review thread is resolved and the pipeline is green before merging.
- Merge method: merge commit (no squash, P-GIT-3).

## Time tracking

Record time on the issue or MR with `/spend` (§9): one entry per work session, **at most 50 minutes**, with the activity and the issue/MR reference. Review and MR work is recorded as well. Agents book time only for a developer and only after that developer confirmed the entry (deviation from P-TIME-1, see "Deviations from the profile"); a longer session is split into several entries of at most 50 minutes.

## Definition of Done

An issue is done, and its MR may be merged, only when every item holds:

1. All acceptance criteria of the issue are met and shown in the MR (manual steps or a test). Since [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) no acceptance test per criterion is required.
2. The pipeline is green at every location recorded in `gam-engineering/pipeline.json` (P-PIPE-2), and the GitHub Actions workflow of the project is green (until #186 is merged: the GitLab CI pipeline). No test is skipped without a written reason in the MR.
3. Every commit follows "Commit messages" above; every commit touching production code names a requirement ID (P-GIT-4).
4. The owning concept document (and Part H, if affected) is updated in the same MR (P-GIT-5, P-HUM-3).
5. The consistency check (goal → story → requirement) shows no new orphan or contradiction if documentation changed.
6. `pnpm run lint` and `biome check` report no errors.
7. The MR title, description, and commit subjects are understandable without looking up IDs (P-GIT-4, P-MR-1, P-HUM-4).
8. A person other than the author reviewed the MR against this list and commented (P-MR-2).
9. Status is current: the MR carries the position in the developer's `team/<handle>/STATUS.md` and the *Status* stage in `ROADMAP.md` for the state after the merge, and the issue is closed or confirmed at the merge (P-ROAD-4).
10. `pre-commit run --all-files` passes: no secrets (Gitleaks), no Semgrep errors, no high/critical vulnerabilities (`pnpm audit --prod`).
11. TypeScript uses explicit types throughout; the linter reports no `any`.
12. No `.env`, secrets, or build output are committed; new environment variables are in `.env.example`.
13. The MR was merged without squash; the branch still exists.
14. Time is recorded per "Time tracking", including the review.
15. The smoke test (#187) passes, once it exists. Before [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) this item was "test first".
16. Existing tests pass, or a broken test that is not about something in scope is deleted and named in the MR ([ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md)).

17. Layers stay separate (school requirement §1): pages and UI components hold no business rule and no database statement, business logic sits in the unit that owns it (ADR-0001), and every database access goes through the access layer of the package `db` (`STACK.md` SCF-C-19).
18. Dependencies and content (school requirements §3, §10): no SaaS service replaces a core function (authentication, database logic, business logic); no experimental or unmaintained dependency, except an exception recorded as an ADR (ADR-0006, Prisma 8 release candidate); every committed image, font, text, and dependency is licence-free, because the repository is public (`concepts/scaffolding.md` SCF-F-28, licence notes).
19. Keys and encryption (school requirements, "Projektanforderungen"): symmetric encryption uses at least AES-256-GCM; its key comes from `.env` on the server or from a key vault (Azure Key Vault, AWS KMS, or HashiCorp Vault), never from the code or the repository; no own cryptographic algorithm (`G-1.N5`); an end-to-end encryption, if it is built (O1), uses libsodium.
20. User interface (school requirements §10): a changed page is built mobile first, readable at 320 pixels without horizontal scrolling, and usable with keyboard and screen reader; the automated accessibility check reports no violation (`G-1.S2`).

Items 15 and 16 apply from the day the sprint plan is merged into `dev`, to work that begins after that day. Items 17 to 20 apply from the day of the merge request `chore/school-requirements-gaps`, to work that begins after that day; they restate school requirements that were already binding through `docs/`, and the reviewer checks them in the MR like items 1 to 14. Merge requests that are already open on that day (`!5`, `!7`, `!9`, `!14`) were written before the rule and are not blocked on these two items; their reviewers check items 1 to 14.

## Releases (P-VER-1…3)

Run `/gam-engineering release [<version>]`, or by hand `node gam-engineering/tools/merge.mjs --release <version> --via Host` (steps in `gam-engineering/tools/MERGING.md`):

1. Merge `dev` → `main` via a release MR (§15.1) that includes the curated `CHANGELOG.md` section, as the release merge key allows (P-MR-5).
2. Create the annotated tag `v<version>` on `main` (§15.2).
3. Pushing the tag publishes the GitLab Release: the CI jobs `release-notes` and `release` take the tag's section of `CHANGELOG.md` as release notes and fail for a tag that is not SemVer or has no section (SCF-AC-6.3). The curated section therefore lists the closed stories (`US-n`, with titles); link the release to the sprint milestone afterwards (§15.4).
4. Set the *Status* stage of every included feature in `ROADMAP.md` to `released` (P-ROAD-4).
