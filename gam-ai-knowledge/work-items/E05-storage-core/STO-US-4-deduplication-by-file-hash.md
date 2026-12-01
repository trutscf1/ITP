---
doc: story
format: gam-ai-knowledge/1
title: "STO-US-4 Deduplication by file hash"
audience: [product, developer, reviewer, agent]
id-prefix: "STO"
status: backlog
sprint: ""
---
# STO-US-4 Deduplication by file hash

> Dropped by [ADR-0012](../../adr/0012-cut-the-scope-to-what-fits-the-time.md) on 2026-12-01: not built; its issue is closed as `status::wontfix`.

One user story of [Storage core: folders, resumable upload, deduplication](epic.md) and the acceptance criteria that decide when it is done. This file is the single source for both; the story issue copies them verbatim (P-DOC-6, P-TRK-2). The story was written by the team as tracker issue US-22 and brought into this form on 2026-10-06; its owner reviews the wording. On 2026-11-24 the grilling made the criteria falsifiable and cut the slice; the story has no interface and so no web slice ([question log](../../concepts/storage-core.qa-log.md), Q425, Q434, Q436, A10, A21). Later the same day `STO-AC-4.1` moved to STO-US-2 as `STO-AC-2.6`; the numbers 4.2 to 4.5 stay (Q452).

## User story

| ID | Title | As a | I want | so that | Priority |
| --- | --- | --- | --- | --- | --- |
| STO-US-4 | Deduplication by file hash | operator | identical files to be stored physically only once | storage space is saved | Should |

## Acceptance criteria

| ID | Title | Given | When | Then |
| --- | --- | --- | --- | --- |
| STO-AC-4.2 | Reference instead of copy | A stored file with a given hash | A file with the same hash is uploaded | Only a reference is created and no second object is stored |
| STO-AC-4.3 | Reference counting | An object referenced by several files | One of the files is deleted | The object is kept until no reference points to it |
| STO-AC-4.4 | Invisible to members | Two members who uploaded identical files | Either of them uses their file | Deduplication is not visible and permissions stay separate per file |
| STO-AC-4.5 | Tested counting | The reference counting of a content object | The unit tests run | They cover reuse, copying, deletion with other references, deletion of the last reference, and a creation at the same time as the last deletion |

## Slices

The vertical slices that deliver this story. One slice is delivered by the story issue itself; every further slice is a child issue of it. Cut of 2026-11-24 from the architecture chapter of the concept (§16, A23); the story has no interface, so it has one slice.

| Slice | Delivers | Blocked by | Issue |
| --- | --- | --- | --- |
| 1 — Reuse of content and reference counting (`storage`) | STO-AC-4.2, STO-AC-4.3, STO-AC-4.4, STO-AC-4.5 | STO-US-3 slice 1 | #59 |

- **Story issue:** #59
- **Weight:** 5
- **Depends on:** STO-US-3 (Chunked upload with resume, #58)
