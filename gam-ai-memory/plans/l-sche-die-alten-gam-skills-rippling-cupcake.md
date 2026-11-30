# Plan: `/gam-engineering frontend` nach dem Merge von !73

## Context

`migrate tools` ist auf `chore/migrate-gam-engineering` umgesetzt. MR !73 ist offen, die Pipeline lief zuletzt noch. Q355 hat entschieden, dass `/gam-engineering frontend` nach dem Merge läuft. Q367: Zuerst wird !73 über die Merge-Policy gemergt, danach zweigt `chore/frontend` von `dev` ab. Q368: `fix/157-clean-web-image` hat 48 nicht committete Änderungen und bleibt unangetastet. Deshalb läuft die Arbeit in einem eigenen Git-Worktree.

Ziel: `STACK.md` §10 bekommt die UI-Skills und Bibliotheken (P-DES-7, P-DES-11). Dazu kommt eine Lückenliste für Themes, Schriftgrößen, Design und Barrierefreiheit (P-DES-9), die über einen Grill in ein Konzept geht. App-Code ändert sich in diesem Lauf nicht.

## Schritte

0. **Worktree für den Merge.** Im Hauptordner bleibt `fix/157` unberührt.
   - `git worktree add .claude/worktrees/migrate chore/migrate-gam-engineering`
   - Darin `node gam-engineering/tools/worktree-setup.mjs`, dann Q367/Q368 in `docs/prompts/trutscf1/manual/2026-11-24.md` loggen.
1. **`/gam-engineering merge 73`** nach `gam-delivery/references/merge.md`:
   - Pipeline-Status und Freigaben per GitLab-REST-API prüfen (`GITLAB_TOKEN`, kein glab).
   - `doc-check --status` per Check-Subagent.
   - Status-Eintrag in `ROADMAP-DETAILS.md` (P-ROAD-4) und `/gam-ai-memory sync` als Commit auf dem MR-Branch.
   - Merge-Pop-up mit den festen Optionen nach P-MR-4 (Policy `ask`, 1 Freigabe), Merge über die API.
   - Ist die Pipeline rot oder fehlt eine Freigabe: anhalten und berichten.
2. **Worktree für frontend:**
   - `git fetch origin dev` und `git worktree add .claude/worktrees/frontend -b chore/frontend origin/dev`
   - Dort `worktree-setup.mjs` ausführen. Den Merge-Worktree aus Schritt 0 entfernen (`/gam-engineering cleanup` oder `git worktree remove`).
3. **frontend Schritt 1 – Erkennen:** `STACK.md` §1, §2, §4, §10 lesen und den Code von `apps/web` und `packages/ui` ansehen: Next.js, React, Radix, Tailwind sowie Overlays und Animationen, für die Motion-Zeilen.
4. **Schritt 2 – Skills und Bibliotheken.** Ein `Q<n>` mit Mehrfachauswahl, so viele Pop-ups wie nötig:
   - **Preset-Zeilen:**
     - `gam-v-impeccable`
     - `react-best-practices` und `tanstack-query-expert` (§1 nennt React)
     - Motion-Zeilen, nur wenn Overlays oder Animationen vorhanden sind
     - `gam-v-break-ui`, `webapp-testing`, `gam-v-ui-prototype`, `gam-v-pick-ui-library`, `gam-v-mobile-native`
   - **Keine shadcn-Zeile**, außer §1 oder §2 nennt shadcn/ui.
   - **Bibliotheken:**
     - Radix als Projektstand
     - TanStack Query
     - Recharts und TanStack Table nur bei Diagrammen oder Tabellen
   - **Fehlende Skills nennen:** `react-best-practices`, `tanstack-query-expert`, `webapp-testing` und `shadcn` sind nicht installiert. Die Zeile bleibt trotzdem stehen.
   - **Wenn `gam-v-impeccable` gewählt wird:** `PRODUCT.md` und `DESIGN.md` nach P-DES-12 behandeln. Den Hook nur über `/gam-engineering frontend hook on` aktivieren, und das nur auf Wunsch.
5. **Schritt 3 – Lückenliste**, nur lesen:
   - Ein Draft-Subagent ruft `gam-frontend` mit der Situation `review` auf `apps/web` und `packages/ui` auf.
   - Er prüft Themes und Schriftgrößen nach P-DES-9 (Tokens in `packages/ui/src/tokens.css`, `accessibility-settings.tsx`), gebaute Eigenlösungen nach P-DES-11 und vorhandene `U`/`NF`-Anforderungen in den Konzepten, z. B. design-system und identity.
6. **Schritt 4 – Bestätigung:** Tabelle *Bereich – Befund – Screen/Datei – Aktion*, dazu ein `Q<n>`: **Alles grillen** (empfohlen) / **Nur Themes** / **Eingang** / **Nein**.
7. **Schritt 5 – Umsetzen** auf `chore/frontend`:
   - §10 schreiben, ggf. den Eintrag in `next.md` und den Status-Eintrag in `ROADMAP-DETAILS.md`.
   - Danach `doc-check` und markdownlint, Commit mit `Co-Authored-By`, Push.
   - MR mit Reviewer tschudea07 anlegen (memory: nur tschudea07 oder schwaigc), dann `/gam-engineering merge` unter der Policy.
8. **Schritt 6 – Grill:** Bei „Alles grillen“ oder „Nur Themes“ den Skill `gam-concept` mit dem Feature und der Lückenliste als Startnotizen starten. Ab da läuft der normale Ablauf in eigenen Runden.

## Verification

- !73 ist auf GitLab im Zustand `merged`; `dev` enthält `gam-engineering/version.json` mit Migration 16.
- Im frontend-Worktree laufen `node gam-ai-knowledge/tools/doc-check.mjs --status` (0 Fehler) und `npx markdownlint-cli2 "gam-ai-knowledge/**/*.md"` (0 Befunde).
- `STACK.md` §10 nennt nur Skills und Bibliotheken, die gewählt wurden. Jede Zeile hat *Loaded by*.
- Der Hauptordner steht weiter auf `fix/157-clean-web-image` mit denselben 48 Änderungen (`git status`).
