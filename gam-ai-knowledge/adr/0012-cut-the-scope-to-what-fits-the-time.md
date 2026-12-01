---
doc: adr
format: gam-ai-knowledge/1
title: "Cut the scope to what fits the time"
audience: [product, developer, reviewer, agent]
status: accepted
date: "2026-12-01"
deciders: ["trutscf1"]
overrides: []
supersedes: []
---
# ADR-0012 — Cut the scope to what fits the time

## In plain words

The project was planned for far more than four people with three hours a week can build. After two sprints there was almost nothing a user could see. From now on stash is a small web app: a member registers, logs in, uploads files, sees the list of their own files, downloads, renames, and deletes them. The files lie in SeaweedFS; PostgreSQL records which file belongs to whom. The app runs on the team's server, and Prometheus with Grafana shows how it is doing. **Uploading and managing files is the most important part.** Everything else of the project application is dropped and reported as a deviation in the final presentation. Every sprint ends with something a user can click through on the live server. Nobody owns a fixed area any more: whoever is free takes the next issue.

## Context

- Real time: 3 hours a week per person. Since the replanning of 2026-12-01 (`tschudea07`, QA0005–QA0008) only two sprints remain: 7 working Tuesdays until the submission on 2027-02-02, about 21 hours per person (`ROADMAP.md`, "Capacity"). One of the four (`schauby1`) works without an AI agent; the other three work with one.
- State on 2026-12-01: 99 open issues, the plan over capacity, 19 services in `docker-compose.yml`, and a web client that shows registration, login, and one legal page. `storage` and `worker` were one-line stubs; `identity` (Hono with Better Auth inside) works.
- The school requires one relational database, Better Auth, Prisma, rate limiting, bot protection, legal pages, offline start, a reverse proxy with TLS, deployment on push to `main`, an ER diagram, and test cases "in a sensible scope" (`docs/anforderungen_software_projekte.md`).
- Decisions of the developer `trutscf1` on 2026-12-01: a first cut (Q381 to Q390), then the reduced scope the developer wrote down and Q392 to Q396 (`docs/prompts/trutscf1/manual/2026-12-01.md`). This ADR records the second, final state.

## Decision

1. **Scope.** Registration and login by e-mail and password; upload, list, download, rename, and delete files; every member sees only their own files; a plain user interface that works with the keyboard alone; legal pages (school rule); Prometheus and Grafana with one dashboard; automatic deployment with TLS.
2. **Dropped** (deviations from `docs/projektantrag.md`, listed in `WORKFLOW.md`): folders, teams, roles, inherited permissions, share links, quotas, audit log; OAuth2, MFA, passkeys, password reset; chunked upload with resume, deduplication, trash; preview, thumbnails, virus scan, OCR, search; offline mode and installable web app; landing page, help center, changelog page, and the headless CMS Strapi with the role *content editor*; logs and traces (OpenTelemetry collector, Loki, Tempo); MongoDB, CouchDB, BullMQ; Storybook, end-to-end and load tests; further work on the design system beyond what is built.
3. **Units and services.** `identity` stays as it is: Hono with Better Auth inside, sessions in Redis, confirmation mail through Mailpit, rate limiting and bot check. The file logic is built as route handlers in `web`, which stores the file content in SeaweedFS through its S3 interface and the owner and name in PostgreSQL through `packages/db`; `web` checks the session with `identity` ([ADR-0007](0007-session-check-through-identity.md)). The units `storage`, `worker`, and `cms` are removed. `docker-compose.yml` keeps postgres, redis, mailpit, seaweedfs, web, identity, proxy, prometheus, grafana, and the one-shot db-migrate (issue #184). Legal pages are Markdown files in `web`.
4. **Pipeline.** One GitHub Actions workflow on the GitHub mirror runs lint, typecheck, and build, a smoke test on pushes to `dev`, and the deployment on pushes to `main`; the GitLab CI pipeline is removed. GitLab stays the home of issues, merge requests, and reviews. This returns to the CI named in the project proposal.
5. **Tests.** New work needs no test of its own; one smoke test (log in, upload, download) runs on `dev`. Existing tests stay as long as they pass without effort; a test that breaks and is not about something in scope is deleted instead of repaired, and the MR lists it. The test-first rule and the rule that every acceptance criterion has a test are lifted (Definition of Done items 1, 15, 16).
6. **Deployment first.** The deployment (#43) and the pipeline are at the top of Sprint 3: `v0.3.0` at the end of Sprint 3 (last merge 2027-01-04) is the first release on the team's server (Q389, Q390).
7. **Pull, not ownership.** Issues are not assigned in advance. Whoever is free takes the top issue of the current sprint milestone and assigns it to themselves before any work on it. An assigned issue is taken: nobody else works on it until its assignee hands it back or over (decision of the developer on 2026-12-01, `WORKFLOW.md`, "Team" item 3), so two people never build the same issue. The board column *In Progress* holds at most **4** issues for the whole team (Q386). Issues that others build on carry the label `path::critical`; `schauby1` takes only issues without it.
8. **Lean cycle.** No concept issue per feature and no regeneration probe per sprint. A story issue with acceptance criteria, one MR with a review by another person, and an updated concept document where one exists are enough. `env.GAM_ENGINEERING_FLOW` stays `full`: the flow `quick` of the gam skills replaces issues by plans and `quick/` branches, which the school rules (one issue and one feature branch per change) do not allow.
9. **Sprint done.** A sprint is done when its release is on `main`, deployed, and its demo works in the user interface on the live server.

## Consequences

- [ADR-0001](0001-five-units-behind-one-origin.md) is partly replaced: two units (`web`, `identity`) behind one origin instead of five. [ADR-0004](0004-add-visitor-and-content-editor-roles.md) is partly replaced: the visitor stays (legal pages), the content editor goes. [ADR-0005](0005-generate-code-per-sprint-from-documents.md) is replaced: no generation from documents, no regeneration probe, no test-first rule. [ADR-0009 (units encode OTLP)](0009-units-encode-otlp-themselves.md) is replaced: units expose Prometheus metrics, no OTLP.
- Concept documents of dropped features stay in `concepts/` with a note *cancelled*; nothing is deleted, so the final presentation can show what was planned.
- About 65 issues are closed with `status::wontfix` and a note pointing here.
- `GOAL.md` is narrowed to storing and managing one's own files; the roles link recipient (R-3) and content editor (R-5) go.
- The rule `AC-TEST` of `doc-check` only warns.
- Risk: the deployment depends on access to the existing server and on the GitHub mirror; if it fails in Sprint 3, `v0.3.0` is shown locally and #43 stays at the top of Sprint 4.
