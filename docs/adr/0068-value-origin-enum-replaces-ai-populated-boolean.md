# 0068. A reserved value-origin enum (admin / ai / imported) replaces the AI-populated boolean

Date: 2026-12-16

## Status

**Accepted** — implements gap **G5** of [ADR-0066](0066-reconcile-admin-write-seams-with-phase-2-record-framework-contract.md)
("adopt the enum now — origin reserved now"). The Phase 2 record framework reserves `origin` on every value
([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md), key design rule 9), which is
an *accepted* framework rule, so this does not depend on the Phase 2 plan owner's confirmation. Follows the
same adopt-the-vocabulary-now pattern as [ADR-0067](0067-optimistic-locking-seam-vocabulary-version-conflict.md)
(G1).

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — key design rule 9 ("every value carries an `origin`: admin, ai, or imported").

## Context

The admin engine records AI provenance as a **boolean** in two places: `PoliticianRecord.aiPopulated` (a
record-level projection rollup that drives the ✦ badge on the profile editor header and the "AI-populated"
tag in the list) and `FieldMeta.aiPopulated` (per-field provenance in the editor draft). The Phase 2 plan
instead reserves a three-value **`origin`** on every value — `admin` (human-entered), `ai` (AI-populate),
`imported` (bulk import, Phase 6) — *now*, so the import and AI phases add no schema or type change (rule 9).

A boolean can only ever say ai / not-ai. It cannot express `imported`, so when Phase 6 import lands, every
`aiPopulated` surface would have to change shape (boolean → something three-valued) across the record type,
the fixtures, the editor draft, the list table, and every test that builds a record — the exact wide retrofit
G1 avoided for `version`. Reserving the enum now is cheaper than migrating the boolean later.

A distinct structure, `AiPopulatedMap` (in `aiPopulate.ts`, the `ai_populated` jsonb), is **not** a boolean:
each entry carries the AI source (`sourceId`, `sourceLabel`) the field was drawn from. It is the AI-populate
mechanism, not a provenance flag, and an entry in it corresponds to `origin: "ai"` on the saved value.

## Decision

1. **One owner of the enum.** Add `src/services/politicians/recordOrigin.ts` as the single owner of the
   `ValueOrigin` type (`"admin" | "ai" | "imported"`), the ordered `ORIGINS` set, `DEFAULT_ORIGIN = "admin"`,
   `isAiOrigin(origin)` (the ✦ badge rule), and the `isValueOrigin` runtime guard. The record type, the draft
   meta, and the UI all read this vocabulary; none re-decides what counts as "AI".

2. **Per-value provenance → `origin`.** `FieldMeta.aiPopulated?: boolean` becomes `FieldMeta.origin?:
   ValueOrigin`. This is the per-value surface rule 9 governs; an absent value means the default `admin`.

3. **The record-level rollup → `origin`.** `PoliticianRecord.aiPopulated: boolean` becomes
   `PoliticianRecord.origin: ValueOrigin`: how the record's content was predominantly sourced. It is a
   *denormalized projection rollup* (the full per-field origin map arrives with the Phase 2 record), not a
   per-value origin — but making it the enum rather than a boolean lets the list express `imported` with no
   later change, and the ✦ badge / "AI-populated" tag now read `isAiOrigin(record.origin)`.

4. **`AiPopulatedMap` stays as the AI mechanism.** It is not migrated to the enum: it carries the AI source
   per field, which the enum does not. It remains `aiPopulate.ts`'s own structure; the bridge is that an
   accepted AI proposal saves the field with `origin: "ai"`. Documented so a reader does not expect it to
   become an origin map.

## Consequences

- Phase 6 import populates `origin: "imported"` with no schema or type change — the point of reserving the
  enum now. Phase 7 AI sets `origin: "ai"`. Neither touches the record type again.
- The ✦ badge rule is now a single tested function (`isAiOrigin`), so the editor header, the list tag, and
  any future per-field badge cannot drift on what "AI-populated" means.
- Adding the enum touched every fixture and every record literal in the tests (mechanical, compiler-driven),
  the same breadth as the `version` field — the cost of a real reserved field over an optional flag.
- The record-level `origin` is a lossy rollup for a mixed-provenance record (some AI fields, some admin): it
  names the dominant provenance, not every value's. The faithful per-field origin map is Phase 2's, and this
  ADR records that the rollup is deliberately coarse, not a second owner of per-value origin.

## Considered alternatives

- **Keep the boolean, add `imported` later.** Rejected: it defers the exact wide retrofit (boolean → enum
  across the record type, fixtures, draft, table, and all tests) that rule 9 reserves the enum to avoid;
  doing it now, while the surface is small, is cheaper and is a decided framework rule.
- **Two booleans (`aiPopulated`, `imported`).** Rejected: provenance is one-of, not a set of independent
  flags; two booleans admit the nonsensical "AI and imported" state and still need a third for admin.
- **Migrate `AiPopulatedMap` to a generic origin map too.** Rejected: that map carries the AI source per
  field, which a bare origin enum cannot; collapsing it would lose the provenance the ✦ badge shows. The map
  is the AI mechanism; `origin` is the saved value's provenance.
- **Keep `PoliticianRecord.aiPopulated` as a boolean, convert only `FieldMeta`.** Rejected: it would leave a
  boolean named `aiPopulated` the ADR set out to remove, and the list could never show `imported`; the
  rollup is cheap to make three-valued now.
