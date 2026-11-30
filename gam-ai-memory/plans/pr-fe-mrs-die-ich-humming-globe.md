# Plan: MR-Reviews erledigen und Change Requests auf eigenen MRs umsetzen

## Context

trutscf1 will alle offenen MRs abarbeiten, auf denen sie/er Reviewer ist (Review posten, bei Approve auch approven), und auf den eigenen MRs offene Change Requests umsetzen. Je MR ein eigener Subagent. Stand GitLab (Projekt 87030014, 2026-11-24, per REST-API gelesen):

**Als Reviewer (trutscf1):**

| MR | Autor | Stand | Aktion |
| --- | --- | --- | --- |
| !62 IDN-US-1 Register by e-mail | tschudea07 | Mein letztes Review 13:52 UTC „Änderungen erbeten (rote Pipeline)“; danach neue Commits bis 14:31 UTC (Transaktion in `confirm`, Test, Doku). Pipeline `failed`, offener Thread von mir. | **Nachreview** → Kommentar, ggf. Thread auflösen, bei Erfüllung approven |
| !70 Chat-Export schwaigc | schwaigc | Mein Review 14:26 UTC „Änderungen erbeten“, seitdem kein Commit | Nichts Neues → nur melden |
| !78 Concept R5 Storage core | schwaigc | Mein Review 14:28 UTC „Änderungen erbeten“, seitdem kein Commit (Konflikt mit `dev`) | Nichts Neues → nur melden |

**Eigene MRs mit Change Requests:**

| MR | Change Request von | Hinweis |
| --- | --- | --- |
| !69 OBS-US-2 Alert-Rule-Test | schwaigc (17.11.) + Session-Review 24.11. | Pipeline failed |
| !73 migrate gam-engineering 1.6.0 | Session-Review 24.11. | Konflikt mit `dev`, Pipeline failed |
| !74 PUB-US-1 Headless CMS (Basis des Stacks) | Session-Review 24.11. | Pipeline failed |
| !77 OBS-AC-1.1 cms (gestapelt auf !74) | Session-Review 24.11. | Pipeline failed |
| !79 Draft PUB-US-1 slice 2 (gestapelt auf !74) | Session-Review 24.11. | Draft, Pipeline failed |
| !81 Offline mode Konzept | Session-Review 24.11., Antwort „Stand der Funde“ bereits gepostet | Konflikt mit `dev`; nur noch offene Punkte |

!71 und !35 betreffen trutscf1 nicht.

## Vorgehen

0. Sessionstart: `node gam-engineering/tools/prompt-export.mjs install-hook` (AGENTS.md-Regel), `/gam-engineering` laden.
1. **Reviews (parallel, je ein Subagent, nur lesend + GitLab-Kommentare):**
   - !62: Agent führt `/gam-engineering review !62` aus (gam-delivery review: Diff seit meinem Review gegen #45 / IDN-AC-1.x, DoD aus `WORKFLOW.md`, Pipeline-Jobs lesen). Postet ein Nachreview als MR-Note (Hinweis „mit KI-Unterstützung entstanden“, wie bisher). Wenn alles erfüllt und Pipeline grün → `POST /merge_requests/62/approve` und eigenen Thread auflösen; sonst Änderungen erbeten mit konkreten Punkten.
   - !70, !78: kein Agent, im Abschlussbericht als „wartet auf Autor:in“ melden.
2. **Revisions (je ein Subagent mit `isolation: "worktree"`, damit der dreckige Arbeitsbaum auf `fix/157-clean-web-image` unberührt bleibt):** Agent führt `/gam-engineering revise !N` aus: offene Punkte aus den Review-Notes/Threads ermitteln, im Branch umsetzen (Conventional Commits, Owning-Doc mitziehen, P-GIT-5), Konflikte mit `dev` per Merge lösen, Lint/Typecheck/Tests/doc-check lokal, pushen, auf jede Note antworten (behoben mit Commit-SHA / begründet abgelehnt), rote Pipeline-Jobs analysieren und beheben.
   - Welle A (parallel): !74, !69, !73, !81
   - Welle B (nach !74, parallel): !77, !79 — zuerst `feature/78-headless-cms` hineinmergen, dann eigene Punkte.
   - Kein Merge, kein Approve eigener MRs, Reviewer nicht ändern (nur tschudea07/schwaigc, nie schauby1).
3. Fragen/Antworten nach `docs/prompts/trutscf1/manual/2026-11-24.md` loggen.
4. Abschlussbericht je MR: was gepostet/approved, welche Punkte behoben, was offen bleibt, Pipeline-Status.

## Verifikation

- Je MR per API prüfen: neue Note vorhanden, bei !62 ggf. `approvals.approved_by` enthält trutscf1.
- Eigene MRs: Head-SHA geändert, `head_pipeline.status` beobachten, `detailed_merge_status` nicht mehr `conflict`, offene Threads beantwortet.
- Lokale Checks in jedem Worktree: `pnpm run lint`, `pnpm run typecheck`, `pnpm test` (soweit ohne DB möglich), `node gam-ai-knowledge/tools/doc-check.mjs`, markdownlint.
