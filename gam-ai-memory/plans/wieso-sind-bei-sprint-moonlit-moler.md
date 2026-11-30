# Sprint 2: offene Stories #82 und #83 schließen

## Context

In Sprint 2 sind noch zwei Issues von trutscf1 offen, beide mit `status::review`:

- #82 OBS-US-1 Telemetry of every unit: Slices !44, !48 und !50 sind nach `dev` gemergt, die Slice-Issues #154 und #155 sind geschlossen.
- #83 OBS-US-2 Operations dashboards and alerts: Slices !47 und !49 sind gemergt, #156 und der Folge-Issue #164 sind geschlossen.

Warum sie offen sind: Die Slice-MRs zielen auf `dev`. GitLab schließt Issues mit `Closes #…` aber nur beim Merge in den Default-Branch `main`. Die Story-Issues selbst hängen nur über „relates_to“/„Part of“ an den Slices. Beim letzten Slice-Merge wurde die Story weder geschlossen noch auf `status::done` gesetzt, obwohl WORKFLOW.md (Z. 101, DoD Punkt 9) das verlangt.

## Schritte (über die GitLab REST API, Projekt 87030014)

1. Bei beiden Stories prüfen, ob jedes Akzeptanzkriterium (OBS-AC-1.x, OBS-AC-2.x) durch einen gemergten Slice abgedeckt ist. Dazu Beschreibung lesen und mit den MRs abgleichen. Fehlt eines, die Story nicht schließen, sondern berichten.
2. Pro Story eine Notiz schreiben: „Alle Slices gemergt (!…), ACs erfüllt, geschlossen“.
3. `PUT /issues/<iid>` mit `{add_labels: "status::done", remove_labels: "status::review", state_event: "close"}`.
4. Prüfen, ob `ROADMAP.md`, `ROADMAP-DETAILS.md` und `team/trutscf1/STATUS.md` OBS-US-1 und OBS-US-2 schon als fertig führen. Wenn nicht, über `/gam-engineering` nachziehen (eigener Branch, MR nach `dev`).

## Verifikation

`GET /issues?milestone=Sprint 2&assignee_username=trutscf1&state=opened` liefert eine leere Liste.
