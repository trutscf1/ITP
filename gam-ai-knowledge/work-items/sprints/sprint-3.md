---
doc: sprint
format: gam-ai-knowledge/1
title: "Sprint 3"
audience: [product, developer, reviewer, agent]
sprint: 3
---
# Sprint 3

The sprint backlog of milestone `Sprint 3`: the stories planned into this sprint and how far each has come. It stays as the record of the sprint after it ends (P-DOC-8). Save it as `sprints/sprint-3.md`.

- **Goal:** Live on the team's server over HTTPS: register, log in, log out, reset the password, read the legal pages; slim stack; metrics of web and identity (ADR-0012).
- **Dates:** 2026-11-24 – 2027-01-11
- **Milestone:** `Sprint 3`

## Stories

Every story whose `sprint` field is 3, in the order of the product backlog. A story carried over to the next sprint moves to that file, and its `sprint` field follows.

| Story | Epic | Status | Weight | Issue |
| --- | --- | --- | --- | --- |
| [PUB-US-1 Set up the headless CMS](../E11-public-content/PUB-US-1-set-up-the-headless-cms.md) | E11 Public content: landing page, help center, changelog, legal pages | done | 8 | #78 |
| [DEP-US-1 Automatic deployment on release to main](../E14-deployment/DEP-US-1-automatic-deployment-on-release-to-main.md) | E14 Deployment: automatic deploy on push to main, TLS | backlog | 5 | #43 |
| [IDN-US-2 Log in and log out with rate limiting](../E03-identity/IDN-US-2-log-in-and-log-out-with-rate-limiting.md) | E03 Identity: accounts, external login, MFA | in-progress | 3 | #46 |
| [IDN-US-6 Reset the password](../E03-identity/IDN-US-6-reset-the-password.md) | E03 Identity: accounts, external login, MFA | in-progress | 2 | #50 |
| [PUB-US-4 Legal pages (imprint, terms, privacy)](../E11-public-content/PUB-US-4-legal-pages-imprint-terms-privacy.md) | E11 Public content: landing page, help center, changelog, legal pages | in-progress | 3 | #81 |
| [OBS-US-1 Telemetry of every unit](../E02-observability/OBS-US-1-telemetry-of-every-unit.md) | E02 Observability baseline | in-progress | 8 | #82 |
