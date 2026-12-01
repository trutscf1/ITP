# Plan: Umfang auf „Dateien hochladen und verwalten“ reduzieren (Runde 2)

## Context

Am 2026-12-01 wurde der Umfang zuerst auf etwa 9 Features gekürzt (ADR-0012 im offenen MR !98). Danach hat der User einen noch kleineren Umfang vorgegeben. stash ist jetzt eine kleine Web-App: Angemeldete Nutzer speichern ihre Dateien in SeaweedFS und holen sie wieder ab. **Das Wichtigste ist, Dateien hochzuladen und zu verwalten.** Grund ist weiter die Kapazität: 3 h pro Woche und Person, noch 13 Dienstage bis 2027-04-06. schauby1 arbeitet ohne KI, und nichts darf von schauby1 abhängen.

Ziel: Ab Sprint 3 läuft auf dem Server ein Produkt, mit dem man sich einloggt, Dateien hochlädt, sieht, herunterlädt, löscht und umbenennt. Jeder Sprint endet mit einer Demo in der Oberfläche.

## Schon erledigt (Runde 1, bleibt gültig)

- GitLab: Zuweisungen von 93 Issues entfernt, das Label `path::critical` angelegt, WIP-Limit 4 auf *In Progress* gesetzt, 50 Issues mit `wontfix` geschlossen (alle auch im neuen Umfang Nicht-Ziele), Issues in neue Sprints verschoben, #184 und #185 angelegt, !35 geschlossen.
- MR !98 (`chore/158-scope-reduction`): ADR-0012, GOAL, ROADMAP, WORKFLOW, STACK, CONTEXT, TEAM, Konzept-Notizen, Backlog und Sprints für den Umfang aus Runde 1. **Diese Runde überarbeitet das weiter.**
- Branch `chore/184-slim-the-stack` (lokal, 4 Commits, nicht gepusht): Legal-Seiten aus Markdown; mongodb, couchdb, **seaweedfs**, clamav, cms, cms-db, collector, loki, tempo und obs-config entfernt; `apps/storage`, `apps/worker`, `apps/cms` und `packages/telemetry` gelöscht; Prometheus-Startskript, Grafana nur noch mit Prometheus. Im Hintergrund läuft noch der Test-Stack `docker compose -p stash-184` (Ports 18080, 15432, 16379, 18025, 13300).

## Entscheidungen Runde 2

| ID | Entscheidung |
| --- | --- |
| Umfang (Text des Users) | Pflicht: Registrierung und Login, Datei hochladen, auflisten, herunterladen und löschen, nur eigene Dateien sichtbar, Speicher SeaweedFS (S3), Zuordnung in Postgres (Prisma), schlichte tastaturbedienbare UI, Prometheus + Grafana mit einem Dashboard, GitHub-Actions-Workflow (Lint, Typecheck, Build, Deploy bei Push auf `main`), Smoke-Test auf dev. Nicht-Ziele: Ordner, Teams, Rollen, Share-Links, Quoten, OAuth, MFA, Passkeys, Chunked Upload, Deduplizierung, Vorschau, Virenscan, OCR, Suche, BullMQ, MongoDB, CouchDB, PWA/Offline, Strapi, Landing, Hilfe-Center, OTel/Loki/Tempo, Storybook, E2E- und Lasttests |
| Nachtrag | „Der wichtigste Aspekt ist Files hochladen und managen“. Upload, Liste, Download und Löschen stehen ganz vorne, Umbenennen kommt als erstes Extra dazu |
| Q392 | Neue Arbeit braucht nur den Smoke-Test (Login, Upload, Download). Bestehende Tests bleiben, solange sie ohne Aufwand grün sind, und werden gelöscht, sobald sie brechen. Test-first und AC-Tests fallen aus der DoD |
| Q393/Q396 | **Identity bleibt wie ist:** Hono-Service mit Better Auth intern, Redis für Sessions, Mailpit und Bestätigungsmail. Nur die Datei-Logik kommt als Route-Handler nach `apps/web` (kein Hono-Storage-Backend). Web prüft die Session bei identity (ADR-0007) |
| Q394 | Passwort-Reset wird gestrichen (#50, #170). tschudea07 informieren, der Branch bleibt erhalten |
| Q395 | Der Name bleibt stash |

Annahmen:
- **A6:** Die Schulpflichten aus `docs/` bleiben, auch wenn der Umfang-Text sie nicht nennt: Rechtstexte (statisch, schon auf dem #184-Branch), Rate-Limit und Bot-Schutz (in identity vorhanden), Caddy mit TLS, ER-Diagramm (#109) und Offline-Start.
- **A9:** Pull-Prinzip, WIP 4 und `path::critical` aus Runde 1 bleiben.
- **A10:** GitLab bleibt Haupt-Repo für Issues und MRs. Die CI läuft als GitHub-Actions-Workflow auf dem GitHub-Mirror, `.gitlab-ci.yml` wird entfernt. Deploy-Secrets liegen in den GitHub-Repository-Secrets. Die Deviation „GitHub Actions → GitLab CI“ in `WORKFLOW.md` entfällt, damit gilt wieder der Projektantrag.
- **A11:** Die S3-Anbindung übernimmt, was auf dem Branch von !35 (`56-sto-us-1-connect-the-storage-backend-to-seaweedfs`, `@aws-sdk/client-s3`) brauchbar ist, und portiert es nach `apps/web`.

Docker-Ziel: postgres, redis, mailpit, **seaweedfs**, web, identity, proxy, prometheus, grafana + db-migrate (9 + 1).

## Sprintplan (Demo jeweils live auf dem Server)

| Sprint | Ende | Demo | Issues (Reihenfolge = Zieh-Reihenfolge) |
| --- | --- | --- | --- |
| 3 → `v0.3.0` | 2027-01-11 | Registrieren, einloggen, **Datei hochladen und in der Liste sehen**, Rechtstexte, alles über HTTPS | #184 (mit SeaweedFS); neu: CI-Workflow GitHub Actions; #43 Deploy über GitHub Actions; #46 + #169 Login; #56 + #105 SeaweedFS-Anbindung in web; #57 Upload; #69 Dateiliste (nur eigene Dateien); #81 Rechtstexte |
| 4 → `v0.4.0` | 2027-01-25 | Herunterladen, löschen, umbenennen; Grafana-Dashboard | #62 Download; #60 (neu zugeschnitten: Datei löschen und umbenennen, ohne Ordner); neu: Smoke-Test auf dev; #82 + #175 Metriken von web; #83 + #179 ein Dashboard |
| 5 → `v0.5.0` | 2027-02-22 | Ganzer Ablauf mit Tastatur, Fehlermeldungen sauber | #141 Feinschliff (Tastatur, leere Liste, Fehler, große Dateien); #109 ER-Diagramm; #150 Web-Konfiguration |
| 6 → `v0.6.0` | 2027-03-15 | Stabile Abgabeversion | Puffer und Bugfixes; Releases |
| Final → `v1.0.0` | 2027-04-05 | Präsentation | #142, #143, #144, #146 |

`path::critical`: #184, CI-Workflow, #43, #56, #57, #169. schauby1 kann zum Beispiel #109, #81, #141 und #62 nehmen.

## Umsetzung

### 0. Aufräumen und Log
- Q392–Q396 und die beiden Nachrichten des Users in `docs/prompts/trutscf1/manual/2026-12-01.md` anhängen.
- Test-Stack abbauen: `docker compose -p stash-184 down`. Volumes anderer Projekte bleiben unberührt.

### 1. Branch `chore/184-slim-the-stack` (Worktree `../wt-184-slim`)
- SeaweedFS wieder aufnehmen: Service, Volume, Healthcheck, `SEAWEEDFS_S3_PORT` und die S3-Variablen in `.env.example`. Auf dem Offline-Overlay wieder eintragen. Mit einem neuen Commit, kein Rewrite.
- #184 auf GitLab umschreiben: Ziel sind 9 + 1 Services. Akzeptanzkriterium 1 anpassen.
- Lint, Typecheck und `pnpm test` laufen lassen (bestehende Tests, die brechen, werden laut Q392 gelöscht statt repariert), dazu `docker compose config --services`. Dann pushen und den MR öffnen (Reviewer tschudea07 oder schwaigc).

### 2. Doku auf MR !98 (gleicher Branch, neue Commits)
- **ADR-0012** neu fassen: der kleine Umfang, Identity bleibt, Datei-Logik in web mit SeaweedFS, GitHub Actions, Smoke-Test statt Test-first, Pull und WIP 4.
- **GOAL.md**: G-1 → „Logged-in members upload their files to the team's server and manage them there: list, download, rename, delete — each sees only their own files.“ R-3 (Link recipient) streichen. G-1.S3 misst den Umfang von ADR-0012. Die Non-Goals um Ordner, Share-Links und Suche ergänzen.
- **ROADMAP.md**: Behalten werden R1, R14 (GitHub Actions), R3 (nur Registrierung und Login, gebaut), R5 (hochladen, auflisten, herunterladen, löschen, umbenennen in SeaweedFS), R6 (schlichte Liste, tastaturbedienbar), R2 (ein Dashboard) und R11 (nur Rechtstexte). Zusätzlich gestrichen: R8 und der Rest von R4 (der gebaute Teil bleibt). Die Milestones laut Sprintplan oben.
- **WORKFLOW.md**: CI/CD auf GitHub Actions. Die DoD ohne die Punkte 1, 15 und 16 zu Test-first und AC-Tests, dafür „Smoke-Test grün, bestehende Tests grün oder gelöscht“. Tabelle *Deviations from the project proposal* auf den neuen Umfang bringen. Commit-Scopes ohne `storage`, `worker`, `cms` (auch in `commitlint.config.ts`, auf dem #184-Branch).
- **STACK.md**: SeaweedFS (`@aws-sdk/client-s3`) bleibt, aber in `web`. Redis und Mailpit bleiben für identity. Die GitHub-Actions-Zeile ergänzen. Removed-Tabelle anpassen.
- **gam-ai-knowledge/tools/doc-check.mjs**: Die Regel AC-TEST (Projektergänzung #138) meldet nur noch Warnungen, keine Fehler mehr (Q392).
- Konzept-Notizen anpassen: storage-core (SeaweedFS bleibt, keine Ordner), web-client (nur Liste), share-links → cancelled, public-content (nur Rechtstexte), design-system (keine weitere Arbeit), identity (kein Reset), deployment (GitHub Actions).
- Work-Items mit dem Skript `replan-work-items.mjs` aus dem Scratchpad neu planen: zusätzlich gestrichen werden IDN-US-6, SHR-US-1, WEB-US-2, WEB-US-4, PUB-US-2, PUB-US-3 und DSA-US-3. Sprints laut Plan.
- `ROADMAP-DETAILS.md` bekommt einen Log-Eintrag, `CLAUDE.md` eine neue Kurzbeschreibung und einen neuen Technikabschnitt.
- Prüfen mit `doc-check` (0 Fehler) und markdownlint, dann committen und pushen.

### 3. GitLab (Skript mit Dry-Run)
- Schließen (wontfix, Notiz zu ADR-0012 Runde 2): #50, #170, #53, #94, #70, #185, #79, #80, #74, #139, #163, #176, #180, #2.
- Notizen zur Korrektur: #56 und #91 („SeaweedFS bleibt, Anbindung in web“, Verweis auf den Branch von !35), #60 (neu zugeschnitten: Datei löschen und umbenennen), #43 (GitHub Actions), #97 (nur Rechtstexte), #92 (schlichte Liste).
- Neue Issues: „CI: GitHub Actions workflow — lint, typecheck, build; deploy on push to main; remove GitLab CI“ (Sprint 3, `path::critical`) und „Smoke test on dev: log in, upload, download“ (Sprint 4).
- Milestones verschieben und die Demo-Texte laut Sprintplan setzen.

### 4. Danach (Sprint-Arbeit, nicht Teil dieses Plans)
Die Issues werden nach dem Pull-Prinzip gezogen. Der Deploy-Wizard für Server-Zugang und GitHub-Secrets läuft beim Ziehen von #43.

## Verifikation
- `docker compose config --services` auf dem #184-Branch zeigt postgres, redis, mailpit, seaweedfs, web, identity, proxy, db-migrate, prometheus und grafana. `docker compose up --wait` macht alles healthy.
- `pnpm run lint`, `pnpm run typecheck` und `pnpm test` sind grün. Tests, die brechen, sind laut Q392 gelöscht und im MR aufgelistet.
- `node gam-ai-knowledge/tools/doc-check.mjs` meldet 0 Fehler, markdownlint ist sauber.
- GitLab lesend: Die offenen Issues passen zum Sprintplan, die gestrichenen tragen `status::wontfix`, die neuen Issues sind angelegt, und jeder Milestone hat ein Demo-Ziel.
