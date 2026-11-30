# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
the commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
The release merge request generates a draft of the next section with `pnpm run changelog:draft`
(`gam-ai-knowledge/WORKFLOW.md`, "Changelog"); pushing the release tag publishes the section as the
GitLab Release.

## [Unreleased]

## [0.2.0] - 2026-11-30

End of Sprint 2 (2026-11-03 to 2026-11-23). `dev` already held the first parts of Sprint 3 when this release was cut, so those are listed too. A story is listed as finished only when its issue is closed; the open slices are marked.

### Added

- Data model and relational schema: nine tables, the Prisma schema with its migrations, seed data, and the entity-relationship diagram. The diagram is drawn as Mermaid text and exported as PNG, not in Vertabelo as the school asks; ADR-0011 records the deviation (SCF-US-4, #41, #151, #152).
- Registration by e-mail with a confirmation link in German and English (IDN-US-1, #45, #167).
- Accessibility modes: colour modes, high-contrast palettes for both themes, palettes for three colour-blind modes, reduced motion, and the settings popover (DSA-US-2, #71).
- Telemetry of every unit: structured log lines with trace IDs, a shared telemetry package, an alert for the error rate, and operations dashboards (OBS-US-1 and OBS-US-2, slices 2 and 3, #154, #155, #156).
- Headless CMS with its content types, health check, and seed of example content (PUB-US-1 slice 1, #78).
- Login and logout with rate limiting, and the session check (IDN-US-2, slice 1 of #46 — open).
- Password reset by e-mail link (IDN-US-6, slice 1 of #50 — open).

### Fixed

- Container scan and secret scan: fixed exceptions, upgraded images, and the redaction of chat exports (#148, #149, #157, #160, #166, #172).
- Unconfirmed accounts are removed by one conditional delete, and a confirmation takes its link only while it exists (IDN-F-4, IDN-F-31; #167).


## [0.1.0] - 2026-11-02

First release, end of Sprint 1: the foundation of the monorepo, the local stack, the shared
contracts, the CI pipeline, and the design system.

### Added

- Monorepo with pnpm workspaces and Turborepo, strict TypeScript, and a quick start
  (SCF-US-1 Set up the monorepo, #38).
- Local development environment: `docker compose up` starts the data services, the reverse proxy,
  and web, also without internet access; the migrations run in a one-shot container before web
  starts (SCF-US-2 Local development environment with Docker Compose, #39).
- Shared contracts: Zod schemas, one common error response, and a generated OpenAPI description
  served at `/api/docs` (SCF-US-3 Shared contracts with Zod and OpenAPI, #40).
- CI pipeline with lint, typecheck, tests, build, accessibility check, secret scan, code scan,
  dependency audit, and container image scan (SCF-US-5 CI pipeline with quality and security
  checks, #42).
- Commit messages checked in a git hook and in CI, and a changelog draft generated from the
  commits (SCF-US-6 Conventional Commits and generated changelog, #44).
- Design system with design tokens, four themes, a theme switcher that remembers the choice, and
  Storybook (DSA-US-1 Design system with design tokens and four themes, #68).
- Relational data model: the Prisma 8 schema, the first migration, and seed data (first slice of
  SCF-US-4, #41).
- Project documentation and the Definition of Done (SCF-US-7, #85); `doc-check` reports every
  acceptance criterion without a test (#138).

### Fixed

- `docker compose up` works on ARM machines: ClamAV runs as linux/amd64 (#148).
- The acceptance tests and Biome also run on Windows and with Node.js 24.
- The commit check of the release merge request accepts the three commits from before the
  workflow.

### Security

- Next.js updated to 16.4.2 against two critical remote code execution flaws and a high-severity
  SSRF.
- Image vulnerabilities without an upstream fix are accepted only with a reason and an expiry in
  `.trivyignore`.
