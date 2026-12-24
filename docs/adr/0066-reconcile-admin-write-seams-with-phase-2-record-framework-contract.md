# 0066. Reconcile the admin politician write-seams with the Phase 2 record-framework function contract

Date: 2026-12-16

## Status

**Proposed** — pending confirmation by the Phase 2 plan owner (Giuliana Wladessa Manca; Lucy is covering
this work while she is away). Several targets below depend on items the Phase 2 plan still marks
*proposal* or defers to a later phase, so this ADR records the mapping and the decisions to take, and
flags what must be confirmed before any seam code changes. Builds on
[ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md) (the accepted Phase 2 Record
Framework) and [ADR-0052](0052-admin-record-projection-distinct-from-public-projection.md) (admin vs
public projection).

Source of the Phase 2 contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, updated 2026-12-07) — §8.3 function contracts, §8.4 error codes, and key design rules 1–10.

## Context

The admin engine (§4.1–§4.13) shipped **eleven write-seams** under `src/services/politicians/`. Each one
validates for real but **defers persistence**, returning the literal discriminant `"write-path-pending"`;
the Phase 2 Supabase body is meant to replace the deferred arm behind the same signature. Phase 2 (this
plan) defines exactly what that body is: a base `records` table, per-type tables, first-class `citations`,
and a fixed set of **database functions** (§8.3) that are the *only* write path, each raising **fixed error
codes** (§8.4), with **optimistic locking** on every write (`version` / `version_conflict`), an **origin**
on every value, and **narrative prose in Sanity** (not Supabase).

An inventory of the eleven seams (read 2026-12-16) shows a clean shared shape but three structural
mismatches with that contract:

- **No optimistic locking.** No seam carries a `version` on input or output; none has a
  `version_conflict` arm. The plan makes `version` mandatory on every write (rule 5, NFR2-S6).
- **No shared error-code vocabulary.** Every seam's failure arm is `{ status: "error"; message: string }`
  with ad-hoc human prose; the only code-like literals are per-field tokens local to each editor
  (`"required"`, `"bad-url"`, `"no-source"`, `"source-undated"`, `"unverified"`). The plan defines ONE
  fixed code set (`invalid_transition`, `must_tick_incomplete`, `publish_blocked`, …) mapped to sentences
  server-side (§8.4).
- **`aiPopulated: boolean` where the plan reserves a three-value `origin`.** The seams record AI
  provenance as a boolean (`PoliticianRecord.aiPopulated`, `FieldMeta.aiPopulated`, `AiPopulatedMap`); the
  plan reserves `origin` (admin / ai / imported) on every value *now* (rule 9) so Phases 6–7 need no schema
  change.

Everything else lines up well and should be stated so it is not re-litigated: the **six-status lifecycle**
(`RecordStatus`) matches, `reviewWorkspace.statusForDecision` already enforces `awaiting_review → verified
/ needs_correction / rejected` and never `published` (verify ≠ publish), `RecordStatusTag` already styles
the six statuses, source-per-claim is already first-class in create/promises/positions/timeline/aiPopulate,
and `duplicateDetection` already grades exact/strong/possible to feed the checklist's duplicate block.

A scope note that frames all of this: the seams are for **Politicians**, which the plan places in **Phase
3**; Phase 2 proves the framework on **Parties and Sources**. So this reconciliation binds the seams to the
*framework contract*, not to Phase 2's two record types. Some seams (bulk, CSV import, AI-populate, the
politician timeline) bind to a later phase and only need the framework to reserve what they assume.

## Decision

Reconcile the seam contract to the Phase 2 record-framework contract along the mapping below. Take the
three "adopt in the seam now" changes as follow-on PRs (each under the usual gate); treat the
proposal-dependent and later-phase items as a tracked backlog, not silent drift.

### 1. Seam → §8.3 function map

| Seam (service fn) | Phase 2 §8.3 function(s) | Notes |
| --- | --- | --- |
| `createPolitician.createPoliticianDraft` | `create_party`/`create_source` family (→ `create_politician`, Phase 3) | The seam's `duplicate` arm pre-empts the checklist's exact-duplicate **block** (Q-2-08) at create time — keep as an earlier guard, not a replacement. |
| `profileEditor.saveProfileDraft` | `save_record` (id, **version**, changed fields, reason → new version) | The canonical save. Needs `version` + a `version_conflict` arm (gap G1). |
| `promisesEditor` / `positionsEditor` / `timelineEditor` save | `save_record` for the type fields **+** `add_citation`/`remove_citation` for the per-claim sources | The seams hold the source inline as `source:{url,date}`; at persistence this becomes a **Source record + a `citations` FK** (G4). Publish-blocker `"no-source"`/`"source-undated"` ↔ the checklist "a field that needs a source has none" block. |
| `channelsEditor.saveChannelsDraft` | `save_record` (channel fields) | By design channels carry an admin-asserted `verified` + record-level `howWeVerify` prose, **no per-claim citation** — this is a deliberate exception to source-per-claim, preserve it. |
| `reviewWorkspace.submitReview` | `verify_record` / `request_correction` / `reject_record` | Already the lifecycle-transition owner; `statusForDecision` matches the plan's transitions exactly. The 5-item `REVIEW_CHECKLIST` + `canVerify` map to **`must_tick_fields` + `field_flags`**; its block conditions map to `must_tick_incomplete` / `open_flags` (G2). |
| (no seam yet) | `publish_checklist` / `publish_record` / `unpublish_record` / `discard_changes` | **No publishing seam exists** — `reviewWorkspace` stops at `verified`. A publish seam must be built to bind these (G3). |
| `bulkOperations.*` | — (Phase 6, Q-2-07) | Plan defers bulk to Phase 6; at persistence this loops the single-record functions with partial-failure. `partyChangeTimelineEvent` is a Politician **timeline** write (Phase 3), not a Phase 2 parties/sources concept. |
| `aiPopulate.*` | — (Phase 7); relies on `origin` reserved now | Replace the boolean with the `origin` enum (G5). |
| `csvImport.*` | — (Phase 6) | `action` new/update/flag ↔ `import_rows.action`; binds to Phase 6. |
| `duplicateDetection.findLikelyDuplicates` | feeds `publish_checklist` | exact → **block**, near-match → **warning** (Q-2-08). Already aligned. |

### 2. Adopt the fixed §8.4 error-code vocabulary (G-codes below: G1 included)

Replace the ad-hoc `{ status: "error"; message }` arm with the plan's **fixed codes** as the shared
contract, and let the Next.js server map code → sentence (the §8.4 table), so the browser never sees a raw
message. Keep per-field validation tokens (`"required"`, `"bad-url"`) as the **field-level** `invalid`
layer — they are distinct from the lifecycle/transition codes (`invalid_transition`,
`required_fields_missing`, `must_tick_incomplete`, `open_flags`, `reason_required`, `publish_blocked`,
`warning_not_acknowledged`, `record_is_published`, `record_is_cited`, `source_retired`,
`manifesto_source_required`, `restore_window_passed`, `same_source`, `unknown_field`,
`not_a_must_tick_field`, `not_authorised`, `not_found`, `version_conflict`).

### 3. Thread optimistic locking now

Add `version` to the save seams' `write-path-pending` payload (in and out) and a `version_conflict` result
arm, even while persistence is deferred, so the editor UI is built for concurrency (the conflict prompt,
§8.4) from the start rather than retrofitted.

### 4. Origin enum, not a boolean

Move `aiPopulated: boolean` → `origin: "admin" | "ai" | "imported"` on each value/citation, matching the
plan's reserved origin (rule 9). The ✦ AI-populated badge then reads `origin === "ai"`.

## The gap / backlog (what to do, and what blocks it)

| # | Gap | Action | Blocked by |
| --- | --- | --- | --- |
| G1 | No `version` / `version_conflict` | Adopt now in the save seams (Decision 3) | none — framework rule is decided |
| G2 | Review checklist ↔ must-tick/flags granularity | Map the 5 items to `must_tick_fields` + `field_flags`; confirm the Politician must-tick set | Phase 3 must-tick field list (Q-2-06 is Parties/Sources only) |
| G3 | No publishing seam | Build a publish seam (checklist + publish + unpublish + discard) | none — can follow the §8.3 contract |
| G4 | Inline source URL vs `citations` FK | Model Source records + citations at persistence | Phase 2 `sources`/`citations` landing |
| G5 | `aiPopulated` boolean vs `origin` enum | Adopt the enum now (Decision 4) | none — origin reserved now |
| G6 | Error prose vs fixed codes | Adopt §8.4 codes (Decision 2) | none |
| G7 | Prose in Sanity | Decide which politician fields (bio, rationales) are Sanity prose vs Supabase facts | Phase 3 field-ownership call |
| G8 | Bulk (§4.13) ahead of Phase-6 sequencing | Confirm the team is content to keep bulk built-but-deferred | plan owner (Q-2-07 defers bulk) |

## Consequences

- The three "adopt now" changes (G1, G5, G6) are self-contained seam refactors that make the admin engine
  forward-compatible with Phase 2 without waiting for the Supabase body; each ships under the usual gate.
- G2, G4, G7 are correctly blocked on Phase 2/3 landing and are now recorded, not discovered late.
- G3 (no publishing seam) is the one genuine *missing* piece in the admin engine surfaced by this exercise.
- Because the reconciliation is written down, a future engineer wiring the Supabase body has a per-seam
  target and knows which arms must change shape, rather than re-deriving it from eleven files.

## Considered alternatives

- **Do nothing until Phase 2 lands.** Rejected: the seams would hit the Supabase body with the wrong result
  shapes (no version, no codes, boolean origin), forcing a rushed retrofit across eleven files and the UI
  that depends on them.
- **Rewrite all eleven seams now to the full contract.** Rejected (for this ADR): several targets depend on
  Phase 2/3 tables and on plan *proposals* that are not this session's to confirm; adopting only the three
  unblocked changes (G1, G5, G6) is the responsible step while the plan owner is away.
- **Treat the seams as the contract and change the plan to match.** Rejected: the plan's data model is
  already accepted (ADR-0051) and owned by the Phase 2 author; the seams are the dependents and should bind
  to it, flagging genuine divergences (G8) for the owner rather than overriding them.
