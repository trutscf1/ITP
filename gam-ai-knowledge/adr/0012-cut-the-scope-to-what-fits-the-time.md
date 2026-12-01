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

The project was planned for far more work than four people with three hours a week can do. After two sprints there was almost nothing a user could see. From now on the project builds a small cloud storage that works end to end: log in, put files in folders, upload, download, preview, search by name, share by link, in an accessible interface, live on the team's server, watched with Prometheus and Grafana. Everything else of the project application is dropped and reported as a deviation in the final presentation. Every sprint ends with something a user can click through on the live server. Nobody owns a fixed area any more: whoever is free takes the next issue from the sprint backlog.

## Context

- Real time: 3 hours a week per person, 13 working Tuesdays left until the submission on 2027-04-06, about 39 hours per person. One of the four (`schauby1`) works without an AI agent; the other three work with one.
- State on 2026-12-01: 99 open issues for 4 people, the plan over capacity (`ROADMAP.md` before this change), 19 services in `docker-compose.yml`, and a web client that shows registration, login, and one legal page. `storage` and `worker` were one-line stubs.
- The school requires one relational database, Better Auth, Prisma, rate limiting, bot protection, legal pages, offline start, a reverse proxy with TLS, deployment on push to `main`, and an ER diagram (`docs/anforderungen_software_projekte.md`). It does not require a document, sync, or object store, a virus scanner, a CMS, or logs and traces.
- Decisions of the developer `trutscf1` in the planning session of 2026-12-01, questions Q381 to Q390 (`docs/prompts/trutscf1/manual/2026-12-01.md`).

## Decision

1. **Scope.** The product keeps: registration (built), login and logout with rate limiting, password reset, folders, upload, download, preview in the browser (images, PDF), search by file name, share links with password and expiry (without teams), themes and accessibility modes, landing page, help, changelog, and legal pages, metrics in Prometheus and Grafana, automatic deployment with TLS.
2. **Dropped** (deviations from `docs/projektantrag.md`, listed in `WORKFLOW.md`): OAuth2 login, TOTP, passkeys; teams, roles, inherited permissions, quotas, audit log; chunked upload with resume, deduplication, trash; account settings and theme in the profile; background processing (thumbnails, virus scan, OCR, job queue); full-text search; offline mode and installable web app; load tests; the headless CMS Strapi and with it the role *Content editor* (R-5); logs and traces (OpenTelemetry collector, Loki, Tempo).
3. **Services.** `docker-compose.yml` keeps postgres, redis, mailpit, web, identity, proxy, prometheus, grafana, and the one-shot db-migrate. MongoDB, CouchDB, SeaweedFS, ClamAV, Strapi with its database, the collector, Loki, Tempo, and obs-config are removed (issue #184). Files are stored on a Docker volume and handled by `web`; the units `storage`, `worker`, and `cms` are removed. Public pages are Markdown files in `web`; the changelog page renders `CHANGELOG.md`.
4. **Deployment first.** The deployment on push to `main` (#43) moves to the top of Sprint 3: the release `v0.3.0` on 2027-01-11 is the first one that runs on the team's server, and every later sprint review is shown on the live URL. A server and a domain exist (Q390).
5. **Pull, not ownership.** Issues are not assigned in advance. Whoever is free takes the top issue of the current sprint milestone and assigns it to themselves at that moment; the school's rule that every story has an assignee is met from then on. The board column *In Progress* holds at most **4** issues for the whole team (Q386). Issues that others build on carry the label `path::critical`; `schauby1` takes only issues without it, so no other issue waits for work done without an AI agent.
6. **Lean cycle.** No concept issue per feature and no regeneration probe per sprint. A story issue with acceptance criteria, a failing test first, one MR with a review by another person, and an updated concept document where one exists are enough. The project flow setting `env.GAM_ENGINEERING_FLOW` stays `full`: the flow `quick` of the gam skills replaces issues by plans and `quick/` branches, which the school rules (one issue and one feature branch per change) do not allow.
7. **Sprint done.** A sprint is done when its release is on `main`, deployed, and its demo path works in the user interface on the live server.

## Consequences

- [ADR-0001](0001-five-units-behind-one-origin.md) is partly replaced: two units (`web`, `identity`) behind one origin instead of five. [ADR-0004](0004-add-visitor-and-content-editor-roles.md) is partly replaced: the visitor stays, the content editor goes; public texts change through a merge request. [ADR-0005](0005-generate-code-per-sprint-from-documents.md) is partly replaced: tests first stays, the regeneration probe goes. [ADR-0009 (units encode OTLP)](0009-units-encode-otlp-themselves.md) is replaced: units expose Prometheus metrics, no OTLP.
- Concept documents of dropped features stay in `concepts/` with the status *cancelled*; nothing is deleted, so the final presentation can show what was planned.
- About fifty issues are closed with `status::wontfix` and a note pointing here; the epic and story issues that stay are retitled to the reduced scope.
- `GOAL.md` loses offline use and the role R-5; success signal G-1.S3 measures the scope of this ADR.
- Risk: the deployment depends on access to the existing server; if it fails in Sprint 3, the release `v0.3.0` is shown locally and the deployment stays at the top of Sprint 4.
