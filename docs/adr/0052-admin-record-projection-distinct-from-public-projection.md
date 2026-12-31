# 0052. The admin record list reads a separate admin projection, not the public published projection

Date: 2026-12-10

## Status

Accepted. Builds on [ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md) (the
six-status record lifecycle) and reuses the public-projection seam established for the Party Directory
([ADR-0036](0036-public-consumer-party-directory-surface.md)).

## Context

Epic 6's admin build spec (§4.1, maintained in the planning docs) asks for the admin **Politicians list** — the first admin record-management
screen. The repo already has one read service of the same family: `src/services/parties`, which reads the
**public published projection** (verified, published facts only — the shape a public visitor sees). The obvious
move is to copy that slice for politicians.

But the admin list is not the public list. Its whole job is to manage work in progress: it must show records in
**every** lifecycle status — `draft`, `awaiting_review`, `verified`, `published`, `needs_correction`,
`rejected` (ADR-0051) — plus the per-record trust signals an editor acts on (no cited source, a source
conflict, missing required fields, AI-populated). The public projection deliberately excludes all of that. If
the admin list read the public projection it would be blind to exactly the records an admin needs to see
(everything not yet published), and if the public surface read the admin projection it would leak drafts.

A second question rode along: the list's **status chip**. The shared `src/components/ui/status-tag.tsx`
(`StatusTag`) is scoped to the three admin-account statuses; its own comment defers the record/workflow statuses
"when their screens land." Those screens are landing now.

Three forces: (1) the public and admin reads must not share one projection; (2) the slice should still follow
the proven fixtures-now / Supabase-view-later seam so the data source can change behind one signature; (3) the
first slice must be shippable before the write/workflow path (the draft→published transitions) exists.

## Decision

1. **A separate admin projection and reader.** Add `src/services/politicians` with its own `PoliticianRecord`
   type and `listPoliticians()` reader that returns records in **all six statuses**, distinct from the public
   `Party` projection. It is a pure service (services `AGENTS.md`: no React/DOM, types beside the service),
   reading fixtures now and the Supabase **admin** view later behind the same signature. The public projection
   and the admin projection are two different reads with two different owners, never one shared table view.

2. **Record statuses graduate into the shared design system, not a feature-local chip.** Add `RecordStatusTag`
   to `status-tag.tsx` (the six lifecycle statuses, each distinguished by fill **and** word, never colour
   alone — WCAG 1.4.1), honouring that file's own "extend this component when their screens land" note, rather
   than duplicating a status chip inside the feature.

3. **Ship the list read-only first.** This slice is the list's **Read** half — search, status/party/level
   filters, display states, trust indicators. Row/bulk **mutations** (select, send-to-review, change-party,
   delete — §4.1 P2/P30–P33) and saved views depend on the write/workflow backend that does not yet exist, so
   they land in later PRs **with** that backend. Selection checkboxes ship with the bulk-actions they drive, so
   the list never presents a control that does nothing.

## Consequences

- The politicians slice looks structurally like the parties slice (type + reader + fixtures + tests) but is a
  deliberately independent projection; the duplication is the boundary, not an accident to DRY away.
- When the Supabase admin view lands, only `listPoliticians()` changes; the list UI and the `PoliticianRecord`
  contract do not. The fixtures (fictional example people — no real-person claims) are deleted at that point.
- `RecordStatusTag` is now the one place record statuses are styled, so the detail, review, and bulk screens
  reuse it rather than re-deriving status colours.
- The read-only-first scope means the Politicians list is navigable and searchable before any write path
  exists; this matches the admin-first build order (§0) where the read layer precedes mutations.

## Considered alternatives

- **Reuse the public `parties` projection shape for politicians.** Rejected: it omits non-published records and
  the trust/workflow fields, which are the admin list's entire reason to exist.
- **A feature-local record-status chip.** Rejected: status chips are a design-system concern; a local
  duplicate would drift from the shared `StatusTag` family and the later record screens would each re-invent it.
- **Build the list with its mutations in one PR.** Rejected: the mutations need the draft→published workflow
  backend (ADR-0051 territory, owned separately); bundling them would block a shippable read screen on a much
  larger write effort.
