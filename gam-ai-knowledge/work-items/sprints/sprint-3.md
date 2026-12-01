---
doc: sprint
format: gam-ai-knowledge/1
title: "Sprint 3"
audience: [product, developer, reviewer, agent]
sprint: 3
---
# Sprint 3

The sprint backlog of milestone `Sprint 3`: the stories planned into this sprint and how far each has come. It stays as the record of the sprint after it ends (P-DOC-8). Save it as `sprints/sprint-3.md`.

- **Goal:** Live on the team's server over HTTPS: register, log in, upload a file and see it in the list of my files, read the legal pages (ADR-0012).
- **Dates:** 2026-11-24 – 2027-01-04 (review 2027-01-05, in the holidays; demo on 2027-01-12)
- **Milestone:** `Sprint 3`

## Stories

Every story whose `sprint` field is 3, in the order of the product backlog. A story carried over to the next sprint moves to that file, and its `sprint` field follows.

| Story | Epic | Status | Weight | Issue |
| --- | --- | --- | --- | --- |
| [PUB-US-1 Set up the headless CMS](../E11-public-content/PUB-US-1-set-up-the-headless-cms.md) | E11 Public content: landing page, help center, changelog, legal pages | done | 8 | #78 |
| [DEP-US-1 Automatic deployment on release to main](../E14-deployment/DEP-US-1-automatic-deployment-on-release-to-main.md) | E14 Deployment: automatic deploy on push to main, TLS | backlog | 5 | #43 |
| [IDN-US-2 Log in and log out with rate limiting](../E03-identity/IDN-US-2-log-in-and-log-out-with-rate-limiting.md) | E03 Identity: accounts, external login, MFA | in-progress | 3 | #46 |
| [STO-US-1 Connect the storage backend to the object storage](../E05-storage-core/STO-US-1-connect-the-storage-backend-to-the-object-storage.md) | E05 Storage core: folders, resumable upload, deduplication | ready | 5 | #56 |
| [STO-US-2 Upload files](../E05-storage-core/STO-US-2-upload-files.md) | E05 Storage core: folders, resumable upload, deduplication | ready | 5 | #57 |
| [WEB-US-1 File browser](../E06-web-client/WEB-US-1-file-browser.md) | E06 Web client: dashboard, file browser, preview | backlog | 8 | #69 |
| [PUB-US-4 Legal pages (imprint, terms, privacy)](../E11-public-content/PUB-US-4-legal-pages-imprint-terms-privacy.md) | E11 Public content: landing page, help center, changelog, legal pages | in-progress | 3 | #81 |
| [DSA-US-3 Keyboard and screen reader shell](../E04-design-system/DSA-US-3-keyboard-and-screen-reader-shell.md) | E04 Design system & accessibility modes | done | 5 | #72 |
