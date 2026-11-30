# Offene Sprint-Issues von trutscf1 ohne eigenen MR (Stand 2026-11-24)

## Context

Frage: Welche meiner offenen Issues in Sprint 2/3 haben noch keinen MR? Abgefragt per GitLab-API (nur lesend), nach Assignee `trutscf1` und Milestone.
Bei `related_merge_requests` sind auch reine Erwähnungen dabei. Bei #151 sind !62, !74 und !77 nur Erwähnungen, kein MR liefert #151.

## Ergebnis

| Issue | Sprint | Status | Warum kein MR | Wer kann es lösen |
| --- | --- | --- | --- | --- |
| #151 ER-Diagramm (SCF-US-4 Slice 2) | 2 | in-progress | Vertabelo-Export ist Handarbeit | Du: DDL importieren, PNG exportieren; danach baut der Agent den MR |
| #41 SCF-US-4 (Story) | 2 | in-progress | Wird mit #151 fertig | Schließt mit dem MR von #151 |
| #82 OBS-US-1 (Story) | 2 | review | Slices 1–3 gemerged; 4–7 gehören anderen Tracks | Andere Owner; Story bleibt offen oder wandert in einen späteren Sprint |
| #83 OBS-US-2 (Story) | 2 | review | Slices 1–2 gemerged, #164 in !69; 3–5 warten auf R3/R5/R9/R14 | Blockiert; in einen späteren Sprint verschieben |
| #81 PUB-US-4 Rechtsseiten | 3 | in-progress | Hängt an #173 (Auslieferung durch web) und #78 | Erst nach !74 und #173 |
| #173 PUB-US-1 Slice 3 (neu, backlog) | 3 | backlog | Hängt an #78 (!74) und #107 (!79) | Erst nach dem Merge von !74 |

Mit MR (nur Review/Merge offen): #78 (!74), #107 (!79 Draft), #164 (!69), #123 (!81), #165 (!77, ohne Milestone).

## Vorschlag für die nächsten Schritte (nichts davon ist heute ohne dich oder ohne Merges machbar)

1. #151: Du importierst `er-diagram-151.sql` aus dem Scratchpad in Vertabelo und exportierst `er-diagram.png`. Danach `/gam-engineering implement 151`: PNG nach `gam-ai-knowledge/images/`, Hinweis „Human step“ in scaffolding.md §8 entfernen, SCF-T-18 aktivieren, MR mit „Closes #151“ und „Closes #41“.
2. #82/#83: Beim Sprint-2-Review in einen späteren Sprint verschieben bzw. als Story-Tracker offen lassen (Teamentscheidung, kein MR).
3. #81/#173: Nach dem Merge von !74 mit `/gam-engineering implement 173`, danach #81.

## Verification

Vor jedem Schritt Liste und MRs erneut über die API prüfen (`GET /issues?assignee_username=trutscf1&milestone=…`, `GET /issues/<n>/related_merge_requests`, nur `state=opened`).
