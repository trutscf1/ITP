---
doc: roadmap
format: gam-ai-knowledge/1
title: Roadmap
audience: [product, developer, reviewer, agent]
---
# Roadmap

The ordered list of features this project builds, for everyone who wants to know what comes next and why (P-ROAD-1). It is derived from the agreed project proposal `docs/projektantrag.md`, cut to what fits the time by [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) on 2026-12-01: stash stores and manages each member's own files, and **uploading and managing files comes first**. Nobody owns a feature: whoever is free takes the next issue of the current sprint (`WORKFLOW.md`, "Team"). Only the lifecycle stage of each feature is tracked here; where work currently stands is in [ROADMAP-DETAILS.md](ROADMAP-DETAILS.md).

One sprint = one release `v0.<sprint>.0`, the final release `v1.0.0` ends Sprint 4, the last sprint (`WORKFLOW.md`, "Sprints and time budget"). The *Version* column names the release in which a feature is complete. From `v0.3.0` on, every release is deployed to the team's server when it reaches `main`.

## Capacity

Project time is **3 hours a week per person** on the working Tuesdays, not in school holidays (ADR-0012). Three of the four work with an AI agent; `schauby1` works without one, so no issue may wait for work of `schauby1` (`WORKFLOW.md`, "Team"). Planning factor: 1 weight point = 0.75 h of human work.

| Sprint | Working Tuesdays from 2026-12-01 | Hours per person | Points per person | Points for the team |
| --- | --- | --- | --- | --- |
| 3 | 12-01, 12-15, 12-22 | 9 | 12 | 48 |
| 4 | 01-12, 01-19, 01-26, 02-02 | 12 | 16 | 64 |

About 21 h per person and 84 h for the team until the submission on 2027-02-02. The review Tuesday of each sprint is part of the count: the demo, the reviews, and the release take about half of it. The review Tuesday of Sprint 3 (2027-01-05) is in the Christmas holidays and adds no time.

**Replanning of 2026-12-01** (`tschudea07`, QA0005–QA0008): only two sprints remain — Sprint 3 until 2027-01-04, Sprint 4 until 2027-02-01. Sprint 5, Sprint 6, and `Final` are folded into Sprint 4 and closed on GitLab; Sprint 4 ends with `v1.0.0`. The release issues that no longer happen (#132 `v0.4.0`, #134, #136) and #128 (`v0.2.0`, already released) are closed. Planned load from the open GitLab issues: Sprint 3 35 of 48 points, Sprint 4 46 of 64 points (story issues and their slice issues are both counted, so the real load is somewhat lower).

## Overview

*Ref* is the short name other rows and documents use for a feature (`R1`). The titles are the original ones, because concept documents and epics are keyed by them; what each feature still contains is in its feature note. Features dropped by ADR-0012 are listed under "Dropped features".

| Version | Feature | Serves | Status | Depends on | Feasibility | Owner | Ref |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1.0 | Scaffolding & shared contracts | G-1.S1 (self-hosting) | in progress | – | high | team | R1 |
| 0.3.0 | Deployment: automatic deploy on push to main, TLS | G-1.S1 (self-hosting) | concept | R1 | high | team | R14 |
| 0.3.0 | Identity: accounts, external login, MFA | G-1 (logged-in members) | concept | R1 | high | team | R3 |
| 0.3.0 | Public content: landing page, help center, changelog, legal pages | G-1.S3 (scope of ADR-0012) | concept | R1 | high | team | R11 |
| 1.0.0 | Storage core: folders, resumable upload, deduplication | G-1 (upload and manage files) | concept | R3 | medium | team | R5 |
| 1.0.0 | Web client: dashboard, file browser, preview | G-1 (manage files) | concept | R5 | medium | team | R6 |
| 1.0.0 | Observability baseline | G-1.S1 (self-hosting) | in progress | R1 | high | team | R2 |
| 1.0.0 | Design system & accessibility modes | G-1.S2 (keyboard) | in progress | R1 | medium | team | R4 |

*Serves* names the part of the project goal in [GOAL.md](GOAL.md) this feature advances. A feature that serves no part of the goal does not belong here (P-GOAL-2).

*Status* is one of these stages (P-ROAD-1) and is updated at every phase boundary, merge, and release (P-ROAD-4):

| Stage | Meaning |
| --- | --- |
| idea | Listed, no concept document yet |
| concept | Concept document in Phases 1–6 |
| ready | Concept approved, issues cut, nothing merged yet |
| in progress | At least one issue being implemented or merged, not all |
| in dev | All stories merged into `dev`, not yet released |
| released | Part of a release tag on `main` |

## Dropped features

Dropped by [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) on 2026-12-01 and reported as deviations from the project proposal in the final presentation (`WORKFLOW.md`, "Deviations from the project proposal"). Their concept documents stay in `concepts/` with the note *cancelled*; the status is the stage the document had reached and does not move any more. Their issues are closed with `status::wontfix`. *Version* is the release the feature was planned for before the cut.

| Version | Feature | Serves | Status | What replaces it | Ref |
| --- | --- | --- | --- | --- | --- |
| 0.6.0 | Teams, roles, inherited permissions, quotas, audit log | G-1 (each member sees only their own files) | concept | Every file belongs to the member who uploaded it | R7 |
| 0.6.0 | Share links with password and expiry | G-1 (manage files) | concept | Nothing; files are not shared | R8 |
| 0.6.0 | Background processing: thumbnails, virus scan, OCR, scheduled jobs | G-1 (upload and manage files) | concept | Nothing | R9 |
| 0.6.0 | Full-text search | G-1 (manage files) | concept | Nothing; the file list is the way to a file | R10 |
| 0.6.0 | Offline mode: installable web app with sync and conflict handling | G-1 (manage files) | concept | Nothing; offline use is a non-goal (G-1.N1) | R12 |
| 0.6.0 | Load tests & operations dashboards | G-1.S1 (self-hosting) | concept | The one dashboard of R2 | R13 |

The optional extensions of the proposal, end-to-end encryption (O1) and Kubernetes (O2), are not planned either.

## Feature notes

**R1 — Scaffolding & shared contracts.** Monorepo, shared contract package, one-command local start, ER diagram of the relational schema. What is left: the slimmed stack (#184: postgres, redis, mailpit, seaweedfs, web, identity, proxy, prometheus, grafana, and the one-shot migration) and the ER diagram (#109).

**R14 — Deployment.** One GitHub Actions workflow on the GitHub mirror runs lint, typecheck, and build on every push, the smoke test on `dev`, and deploys the stack to the team's existing server on push to `main`, with TLS through the reverse proxy (#186 workflow, #43 deployment job). GitLab CI is removed. First release on the server: `v0.3.0`.

**R3 — Identity**, unchanged as built: registration by e-mail with a confirmation link, login and logout with rate limiting and bot check, in the unit `identity` (Hono with Better Auth inside, sessions in Redis, mail through Mailpit). What is left: the login page and logout in `web` (#46, #169). Password reset, external login, and MFA are dropped.

**R11 — Public content**, reduced to the legal pages (imprint, terms, privacy) as Markdown files in `web`, reachable without login (school rule, #81). No landing page, help center, changelog page, or CMS.

**R5 — Storage core**, reduced to the core of the product: upload a file, list one's own files, download, rename, and delete. The file content lies in SeaweedFS (S3 interface), owner and name in PostgreSQL; the route handlers live in `web` and check the session with `identity`. No folders, resumable upload, deduplication, or trash (#56, #105, #57, #62, #60).

**R6 — Web client**, reduced to one plain page with the member's files and the actions upload, download, rename, delete, usable with the keyboard alone (#69, #141). No dashboard, preview, or search.

**R2 — Observability baseline**, reduced to metrics: `web` exposes Prometheus metrics, Prometheus collects them, Grafana shows one dashboard (#82, #175, #83, #179).

**R4 — Design system & accessibility modes.** What is built stays (tokens, themes, colour modes, keyboard shell); no further stories. The keyboard operation of the file page is part of #141.

## Milestones

What must be finished when each milestone ends. A milestone is one sprint and one GitLab milestone; its demo is copied into the milestone description on GitLab. Due dates and review dates are in `WORKFLOW.md`. Issues are listed in the order they are taken (top first); whoever is free takes the top open issue (`WORKFLOW.md`, "Team").

**Exit criteria for every milestone:**

- The demo of the milestone works in the user interface on the live server (from Sprint 3 on).
- All listed issues are `status::done`, or moved to the next milestone at the review with a note.
- The smoke test is green on `dev` (from Sprint 4 on).
- The release MR is merged by the due date, the tag is set, `CHANGELOG.md` lists the closed issues, and the release is deployed.
- Status is current (`ROADMAP.md`, `ROADMAP-DETAILS.md`).

| Milestone | Release | Demo on the live server | Issues, in the order they are taken |
| --- | --- | --- | --- |
| Sprint 3 | `v0.3.0` | Register, log in, **upload a file and see it in the list of my files**, read the legal pages, all over HTTPS on the team's domain | #184 slim the stack; #186 GitHub Actions workflow; #43 deployment job; #46 and #169 login and logout; #56 and #105 SeaweedFS in `web`; #57 upload; #69 list of my files; #81 legal pages; release #130 |
| Sprint 4 | `v1.0.0` | Download, delete, and rename my files; one dashboard in Grafana; the whole flow with the keyboard alone, clean error messages. Then the submission state of `main` and the final presentation on 2027-02-02 | #62 download; #60 delete and rename; #187 smoke test on `dev`; #82 and #175 metrics of `web`; #83 and #179 dashboard; #141 polish of the file page; #109 ER diagram; #150 web configuration; closing tasks from 2027-01-26 on: #142 slides, #143 report of deviations, #144 demo script, #146 freeze and release `v1.0.0`. The presentation must contain what `docs/anforderungen_software_projekte.md` ("Präsentation") requires: the agreed goals and every deviation (ADR-0012); hours per person in relation to what was achieved (GitLab time tracking, report #143); the share in percent each person contributed (report #143, agreed by all four); a résumé; the database model (ER diagram #109); a live presentation of the product (#144). Every person speaks at most 10 minutes |

If the deployment cannot reach the server by 2027-01-04, `v0.3.0` is shown locally and #43 stays at the top of Sprint 4 (ADR-0012, risk).
