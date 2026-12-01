---
doc: goal
format: gam-ai-knowledge/1
title: Project goal
audience: [product, developer, reviewer, agent]
---
# Project Goal

What this project is for, in one sentence, for everyone who decides what gets built — product owners, developers, reviewers, and agents. It is the root of every document in `gam-ai-knowledge/`: everything else is derived from this page and must not contradict it (P-GOAL-1…3). Changing anything here is a deliberate decision: record an ADR, then re-check every roadmap feature, feature goal, and user story that depends on the changed part.

## Source

Project application: [docs/projektantrag.md](../docs/projektantrag.md), the agreed project proposal. `G-1` and the success signals below must be consistent with it (P-GOAL-1); the final presentation reports every deviation from it. [ADR-0012](adr/0012-cut-the-scope-to-what-fits-the-time.md) of 2026-12-01 cut the scope to what fits the time: stash stores and manages each member's own files; organizing in folders, searching, sharing, offline use, and the content management system were removed, and with them the roles link recipient and content editor.

## G-1 — Goal

> Logged-in members upload their files to the team's server and manage them there — list, download, rename, delete — and each member sees only their own files.

## Target users

| ID | User group (role) | What they need from the product |
| --- | --- | --- |
| R-1 | Member | A person with an account who uploads their files and lists, downloads, renames, and deletes them, also with the keyboard only. |
| R-2 | Operator | The person who runs stash on the team's server and needs to start it with one command and see errors and load at once. |
| R-4 | Visitor | A person without an account who reads the legal pages (imprint, terms, privacy) to learn who operates stash. |

The role names in user stories (`As a …`) are taken from this table.

## Success signals

Measurable signs that G-1 is reached — at most three, each with a number.

| ID | Signal | Target |
| --- | --- | --- |
| G-1.S1 | Self-hosting: the complete system starts on one own server | 1 command, 0 required services on the internet, shown at the final submission on 2027-04-06 |
| G-1.S2 | Keyboard: the core flow works without a mouse | register, log in, upload, list, download, rename, delete with the keyboard only, shown on 2027-04-06 |
| G-1.S3 | Scope: the features kept by ADR-0012 work in the final presentation | every feature of ADR-0012 item 1 demonstrated on the live server on 2027-04-06 |

## Non-goals

What this project deliberately does not do. A feature, story, or requirement that conflicts with a non-goal is rejected, or the non-goal is changed first via ADR.

| ID | Non-goal | Why |
| --- | --- | --- |
| G-1.N1 | Native desktop or mobile sync clients, offline use | stash is a web app that needs the server (ADR-0012). |
| G-1.N2 | Real-time co-editing of office documents | An online office is a product of its own and outside the project time. |
| G-1.N3 | Payment, billing, or pricing plans | Nothing is sold. |
| G-1.N4 | Production operation for external users with an availability guarantee | It is a school project without an operations team. |
| G-1.N5 | Own implementations of cryptographic algorithms | Established libraries are safer than self-written cryptography. |
| G-1.N6 | Folders, sharing, search, and preview | They do not fit into the time; uploading and managing one's own files comes first (ADR-0012). |
| G-1.N7 | A product that others install and run themselves | stash runs on the team's server only (ADR-0012). |

End-to-end encryption and Kubernetes operation were optional extensions of the project application; they are not planned ([ROADMAP.md](ROADMAP.md), "Dropped features").
