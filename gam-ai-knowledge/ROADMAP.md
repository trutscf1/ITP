---
doc: roadmap
format: gam-ai-knowledge/1
title: Roadmap
audience: [product, developer, reviewer, agent]
---
# Roadmap

The ordered list of features this project builds, for everyone who wants to know what comes next and why (P-ROAD-1). It is derived from the agreed project proposal `docs/projektantrag.md`, cut to what fits the time by [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) on 2026-12-01. Nobody owns a feature: whoever is free takes the next issue of the current sprint (`WORKFLOW.md`, "Team"). Only the lifecycle stage of each feature is tracked here; where work currently stands is in [ROADMAP-DETAILS.md](ROADMAP-DETAILS.md).

One sprint = one release `v0.<sprint>.0`, the final release is `v1.0.0` (`WORKFLOW.md`, "Sprints and time budget"). The *Version* column names the release in which a feature is complete; its stories are spread over the sprints up to that release (chapter "Milestones"). From `v0.3.0` on, every release is deployed to the team's server when it reaches `main`.

## Capacity

Project time is **3 hours a week per person** on the working Tuesdays, not in school holidays (decision of 2026-12-01, ADR-0012). Three of the four work with an AI agent; `schauby1` works without one, so no issue may wait for work of `schauby1` (`WORKFLOW.md`, "Team"). Planning factor: 1 weight point = 0.75 h of human work.

| Sprint | Working Tuesdays from 2026-12-01 | Hours per person | Points per person | Points for the team |
| --- | --- | --- | --- | --- |
| 3 | 12-01, 12-15, 12-22 | 9 | 12 | 48 |
| 4 | 01-12, 01-19 | 6 | 8 | 32 |
| 5 | 01-26, 02-02, 02-16 | 9 | 12 | 48 |
| 6 | 02-23, 03-02, 03-09 | 9 | 12 | 48 |
| Final | 03-16, 03-30 | 6 | 8 (closing tasks only) | 32 |

About 39 h per person and 156 h for the team until the submission on 2027-04-06. The review Tuesday of each sprint is part of the count: the demo, the reviews, and the release take about half of it.

## Overview

*Ref* is the short name other rows and documents use for a feature (`R1`). The titles are the original ones, because concept documents and epics are keyed by them; what each feature still contains is in its feature note. Features dropped by ADR-0012 are listed under "Dropped features".

| Version | Feature | Serves | Status | Depends on | Feasibility | Owner | Ref |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0.1.0 | Scaffolding & shared contracts | G-1.S1 (self-hosting) | in progress | – | high | team | R1 |
| 0.3.0 | Deployment: automatic deploy on push to main, TLS | G-1.S1 (self-hosting) | concept | R1 | high | team | R14 |
| 0.3.0 | Identity: accounts, external login, MFA | G-1 (data under their control) | concept | R1 | high | team | R3 |
| 0.4.0 | Observability baseline | G-1 (on their own server) | in progress | R1 | high | team | R2 |
| 0.5.0 | Storage core: folders, resumable upload, deduplication | G-1 (store and organize files) | concept | R3 | medium | team | R5 |
| 0.5.0 | Web client: dashboard, file browser, preview | G-1 (organize, search, and use files) | concept | R4, R5 | medium | team | R6 |
| 0.6.0 | Share links with password and expiry | G-1 (share files) | concept | R5 | high | team | R8 |
| 0.6.0 | Public content: landing page, help center, changelog, legal pages | G-1.S3 (scope of ADR-0012) | concept | R1 | high | team | R11 |
| 0.6.0 | Design system & accessibility modes | G-1.S2 (accessibility) | in progress | R1 | medium | team | R4 |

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
| 0.6.0 | Teams, roles, inherited permissions, quotas, audit log | G-1 (share; data under their control) | concept | Every file belongs to one member; sharing only through share links (R8) | R7 |
| 0.6.0 | Background processing: thumbnails, virus scan, OCR, scheduled jobs | G-1 (store and search files) | concept | Preview in the browser (R6) | R9 |
| 0.6.0 | Full-text search | G-1 (search files) | concept | Search by file name (R6) | R10 |
| 0.6.0 | Offline mode: installable web app with sync and conflict handling | G-1 (data under their control) | concept | Nothing; offline use was removed from G-1 | R12 |
| 0.6.0 | Load tests & operations dashboards | G-1 (on their own server) | concept | The dashboard of R2 | R13 |

The optional extensions of the proposal, end-to-end encryption (O1) and Kubernetes (O2), are not planned either.

## Feature notes

**R1 — Scaffolding & shared contracts.** Monorepo, shared contract package, one-command local start, CI with lint, tests, and security checks, ER diagram of the relational schema. What is left: the ER diagram (#109) and the slimmed stack (#184): 8 services plus the one-shot migration.

**R14 — Deployment.** Automatic deployment of the stack on push to `main` to the team's existing server, TLS through the reverse proxy (school requirement). First release on the server: `v0.3.0` at the end of Sprint 3 (#43, top of Sprint 3). Concept: `concepts/deployment.md`.

**R3 — Identity**, reduced to: registration by e-mail (built), login and logout with rate limiting and bot protection, password reset. External login (OAuth2) and MFA (TOTP, passkeys) are dropped; the school lists MFA as optional.

**R2 — Observability baseline**, reduced to metrics: `web` and `identity` expose Prometheus metrics, Prometheus collects them, Grafana shows the dashboard *Operations overview* and alerts when a unit falls silent or its error rate rises. Logs, traces, and the OpenTelemetry collector are dropped.

**R5 — Storage core**, reduced to: folders, upload, download, rename, move, delete. Files are stored on a Docker volume and handled by `web`; no object storage, no resumable chunked upload, no deduplication, no trash.

**R6 — Web client**: file browser, preview of images and PDFs in the browser, search by file name, end-to-end tests of the core flows.

**R8 — Share links**: public link to a file or folder with optional password and expiry date; without teams or permissions.

**R11 — Public content**, without a content management system: landing page, help, changelog, and legal pages (imprint, terms, privacy) as Markdown files in `web`, reachable without login (school rule); the changelog page renders `CHANGELOG.md`. Texts change through a merge request.

**R4 — Design system & accessibility modes**: design tokens, themes, screen reader support, keyboard operation, high contrast, colour-blind modes, reduced motion (WCAG); the theme is kept in the browser, not in a profile. Ends with the accessibility audit of all screens (#139).

## Milestones

What must be finished when each milestone ends. A milestone is one sprint and one GitLab milestone; its *Demo* is copied into the milestone description on GitLab. Due dates and review dates are in `WORKFLOW.md`. Issues are listed in the order they are taken (top first); whoever is free takes the top open issue (`WORKFLOW.md`, "Team").

**Exit criteria for every milestone:**

- The demo of the milestone works in the user interface on the live server (from Sprint 3 on).
- All listed issues are `status::done`, or moved to the next milestone at the review with a note.
- Each acceptance criterion of a done story is shown by a passing test carrying its `AC` ID.
- The release MR is merged by the due date, the tag is set, `CHANGELOG.md` lists the closed stories, and the release is deployed.
- Status is current (`ROADMAP.md`, `ROADMAP-DETAILS.md`).

| Milestone | Release | Demo on the live server | Issues, in the order they are taken |
| --- | --- | --- | --- |
| Sprint 3 | `v0.3.0` | Register, log in, log out, reset the password, read the legal pages, all over HTTPS on the team's domain | #184 slim the stack; #43 deployment on push to `main`; #46 and #169 login; #50 and #170 password reset; #81 legal pages from Markdown; #82, #175, #176 metrics of `web` and `identity`; #109 ER diagram; release #130 |
| Sprint 4 | `v0.4.0` | Upload a file and see it in the file list; the operations dashboard in Grafana | #56 file storage on a volume; #57 upload; #69 file browser; #179 dashboard *Operations overview*; #180 alert when a unit falls silent; #2 corporate identity; release #132 |
| Sprint 5 | `v0.5.0` | Create folders, download, preview a picture or PDF, find a file by its name, read the landing page | #60 folders; #62 download; #70 preview; search by file name (new issue); #79 landing page; #163 screen reader support for files; release #134 |
| Sprint 6 | `v0.6.0` | Share a file by link with password and expiry, open it as a link recipient; help and changelog; end-to-end tests green | #53 share links; #80 help and changelog; #74 end-to-end tests; #139 accessibility audit; #141 polish and bugfix reserve; release #136 |
| Final | `v1.0.0` | No new features. Submission state of `main`, final presentation | #142 slides, #143 report of deviations, #144 demo script, #146 freeze and release. The presentation must contain what `docs/anforderungen_software_projekte.md` ("Präsentation") requires: the agreed goals and every deviation (ADR-0012); hours per person in relation to what was achieved (GitLab time tracking, report #143); the share in percent each person contributed (report #143, agreed by all four); a résumé; the database model (ER diagram #109); a live presentation of the product (#144). Every person speaks at most 10 minutes |

If the deployment cannot reach the server by 2027-01-11, `v0.3.0` is shown locally and #43 stays at the top of Sprint 4 (ADR-0012, risk).
