# 0053. The admin politician detail ships as a read-only grouped-IA shell, with a pure Overview seam

Date: 2026-12-11

## Status

Accepted. Builds on [ADR-0052](0052-admin-record-projection-distinct-from-public-projection.md) (the admin
politician projection and its fixtures-now / Supabase-view-later seam) and reuses the detail-route pattern
established for the public Party profile ([ADR-0036](0036-public-consumer-party-directory-surface.md)).

## Context

Epic 6's admin build spec (§4.3, maintained in the planning docs) replaces the old four-tab politician editor
(Profile · Bills · Sources · History) with a **grouped, progressive-disclosure IA**: three primary tabs —
`Overview` · `Identity & career` · `Stances & record` — with `Identity & career` holding Profile/Timeline/
Channels and `Stances & record` holding Promises/Positions/Bills; Sources becomes a right-rail and History a
top-bar log. The spec also draws a sharp line in the Overview: a **needs-attention** strip of *fixable* items
(missing source, unverified, etc.) shown **separately and calmly** from an informational note about editorial
**reader flags** ("N events flagged 'worth checking' — published for readers, not a task").

Two forces shape how much to build now:

1. **The per-section data does not exist yet.** The list projection (ADR-0052) carries identity + trust
   summary fields, but promises, positions, bills, timeline and channels are later records with their own
   services. Building their editors now would mean inventing data and shipping controls that cannot work.
2. **The Overview *can* be real today.** Its needs-attention strip is derivable purely from fields the list
   projection already carries (`hasSourceProblem`, `sourceCount`, `missingFields`, `status`, `verified`).

A third, smaller question: where does the needs-attention logic live — in the detail component, or behind a
seam? The repo's services AGENTS.md puts domain logic in a pure service beside its data, with the UI depending
down onto it, never the reverse.

## Decision

Three decisions, recorded together because they share one rationale (ship a *true* shell, not a fake one):

1. **Read-only shell with the full grouped IA.** Build the three primary tabs and the nested sub-tabs now,
   over the record resolved by slug (`getPoliticianBySlug`, 404 on an unknown slug so a list row is never a
   dead link). Every per-section panel renders an honest **"not yet available"** placeholder (§5 "unavailable,
   not blank"), and the screen offers **no control it cannot yet perform** — no Edit/Save/Publish buttons, no
   Sources rail, no History log. Those land with the write/workflow path in later PRs.

2. **The Overview is live, behind a pure seam.** A new `src/services/politicians/politicianOverview.ts`
   exposes `deriveNeedsAttention(record)`, pure and non-mutating, returning the attention **kind** (and the
   missing-field names) — not the copy. The feature layer owns the wording. The detail component is therefore
   presentation-only. The **reader-flags** note is kept visually and semantically separate and, because its
   data (timeline/per-claim events) does not exist yet, renders as a calm informational placeholder — never
   mixed into the needs-attention task list.

3. **Reuse the Tabs design-system primitive for the a11y contract.** The grouped IA uses the existing Radix
   `Tabs` primitive (ADR-0011), which carries `role=tablist/tab/tabpanel`, roving tabindex, arrow-key
   navigation and `aria-selected` for free, rather than hand-rolling tab semantics.

## Consequences

**Good:** the list→detail path is reachable and never dead; the Overview delivers real editor value on day
one; the needs-attention logic is unit-testable in Node, independent of React, and its order/rules are pinned
by tests; the honest placeholders set correct expectations and consume `getPoliticianBySlug` (which ADR-0052's
review flagged as not-yet-used); the detail component stays presentation-only, so swapping the Supabase admin
view in behind the same signature changes no UI.

**Costs / trade-offs:** the screen is visibly partial (many "not yet available" panels) until the editors
ship — accepted, because a reachable, honest shell beats a hidden route or fabricated data. The reader-flags
note shows no real flags yet; it is scaffolding for the timeline/per-claim PRs. If the spec's Overview
"section cards show count + status + Edit" wording is taken literally, this slice under-delivers (no counts,
no Edit) — deliberately, since counts and edit depend on data and flows that do not exist yet.

**Alternatives rejected:** (a) defer the whole detail screen until the editors exist — leaves list rows as
dead links and ships no Overview value; (b) build the editors now against invented data — violates the
source-tracing and "unavailable not blank" rules and ships controls that cannot work; (c) put the
needs-attention derivation inline in the component — buries testable domain logic in the view and breaks the
services-own-their-logic boundary.
