# 0070. A publishing seam binds the Phase 2 §8.3 publish functions (the one missing admin write-seam)

Date: 2026-12-17

## Status

**Accepted** — implements gap **G3** of [ADR-0066](0066-reconcile-admin-write-seams-with-phase-2-record-framework-contract.md)
("No publishing seam → build a publish seam (checklist + publish + unpublish + discard); blocked by: none —
can follow the §8.3 contract"). G3 is the one genuine *missing* piece the reconciliation surfaced, and it is
unblocked: the §8.3 function contract is an *accepted* part of the Phase 2 record framework
([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md)), so building the seam against
it does not depend on the plan owner. Reuses the three vocabularies already adopted:
[ADR-0067](0067-optimistic-locking-seam-vocabulary-version-conflict.md) (G1, `version` / `version_conflict`),
[ADR-0068](0068-value-origin-enum-replaces-ai-populated-boolean.md) (G5, `origin`), and
[ADR-0069](0069-fixed-error-code-vocabulary-replaces-ad-hoc-error-prose.md) (G6, the §8.4 `code` arm). Builds
on [ADR-0063](0063-reviewer-workspace-checklist-verify-not-publish.md), which stops deliberately at `verified`.

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — §8.3 database functions (`publish_checklist`, `publish_record`, `unpublish_record`,
`discard_changes`), §8.4 error codes, key design rules 5 (optimistic locking) and 9 (origin).

## Context

The admin engine shipped eleven write-seams; the reconciliation (ADR-0066) found that `reviewWorkspace` stops
at `verified` and **no seam binds the Phase 2 publishing functions**. Under the six-status lifecycle (§1,
ADR-0051) **verify and publish are two distinct human steps**: verifying moves a record to `verified`;
publishing is a separate deliberate act that moves `verified → published` and makes the record public. The
§8.3 contract names four functions for that step — `publish_checklist` (compute what blocks/warns a publish),
`publish_record`, `unpublish_record`, `discard_changes` — each raising fixed §8.4 codes, under optimistic
locking. Without a seam, a future engineer wiring the Supabase body has no agreed result shape for publishing,
and the admin UI has nowhere to host the deliberate publish decision.

The other reconciliation gaps are correctly excluded from this change: G2 (must-tick granularity) and G7
(Sanity prose ownership) are blocked on the Phase 3 field-ownership calls; G4 (inline source → `citations` FK)
is blocked on Phase 2 `sources`/`citations` landing; G8 (bulk sequencing) needs the plan owner. G3 is the only
unblocked remaining item.

## Decision

Build `publishWorkspace` as the publishing seam, following the established write-seam pattern (ADR-0054..0063):
**pure, Node-testable, persistence deferred** — each function validates/classifies for real and returns the
literal discriminant `"write-path-pending"` without writing; the Phase 2 Supabase body replaces the deferred
arm behind the same signature with no caller change. The seam reuses the reconciled vocabularies rather than
re-inventing them.

### 1. `publish_checklist` → `derivePublishChecklist(record)`

Pure. Returns hard **blocks** (each maps to §8.4 `publish_blocked`) and **warnings** (each maps to §8.4
`warning_not_acknowledged`), derived only from the list projection so the checklist the UI shows is the one the
publish gate enforces (defense in depth).

- Blocks: `required_fields_missing` (missing required fields), `no_dated_source` (no cited+dated source — a
  record is never published without a dated source, mirroring the reviewer's `sourceAttachedDated` gate),
  `unresolved_source_problem` (an open source conflict/broken link, §6.6.2).
- Warnings: `ai_populated` (`origin === "ai"`, ADR-0068) — a human must confirm they checked an AI-populated
  record before it goes public.

### 2. `publish_record` → `verified → published`

Gates in order: publisher identity (`invalid`); only a `verified` record (`invalid_transition`); no checklist
blocks (`publish_blocked`); every warning acknowledged (`warning_not_acknowledged`); version is latest
(`version_conflict`). On a clean pass returns `write-path-pending` with the transition (status `published`,
bumped version). `latestVersion` defaults to the record's own version (single-editor fixture world never
conflicts); the Phase 2 body passes the freshly-fetched latest so a concurrent publish is caught.

### 3. `unpublish_record` → `published → verified`

Gates: publisher identity + reason required (`invalid`); only a `published` record (`invalid_transition`);
version is latest (`version_conflict`). Returns the record to `verified` (facts intact; only the public
projection is removed), not `draft`.

### 4. `discard_changes` → drop unpublished edits, revert to the live version

Gates: publisher identity (`invalid`); a live published version must exist (`publishedAt` present) else
`invalid_transition`; a currently-`published` record has no pending edits to discard (`invalid_transition`);
version is latest (`version_conflict`). Returns to `verified`.

### 5. Error-layer boundary (same as ADR-0069)

Input-shaped problems (missing publisher, empty reason) surface via the field-level `invalid` arm so the form
can point at the field. The §8.4 codes `not_authorised` and `reason_required` are the Phase 2 backend's
authoritative re-raise of the same conditions (defense in depth) and stay in the code vocabulary. The UI maps
every `error` arm `code` through the shared code→sentence table (ADR-0069); the browser never sees a raw code.

## The deferred / Phase-2 parts (reserved, not guessed)

- **Persistence** — the real §8.3 functions + the status change + the audit log are the Phase 2 write path
  (every seam defers this).
- **`record_is_cited`** on unpublish — the `citations` table lands in Phase 2 (ADR-0066 G4), so the "a cited
  record cannot be freely unpublished" guard is reserved in the §8.4 vocabulary and enforced by the backend,
  not derivable from this list projection.
- **Pending-delta detection and `restore_window_passed`** on discard — the list projection carries no
  draft-vs-live diff and no window policy; both are Phase 2 settings, reserved here, not inferred.

## Scope of the UI

`PublishWorkspace` surfaces the forward publish step (the `verified` queue → the checklist + the acknowledge
gate → Publish), with an HONEST deferred result that never claims the record went live. Unpublish and discard
are seam functions proven by the service tests; their controls belong on the record-detail screen (a Phase 2/3
route) and reuse the same seam. The result alert maps the §8.4 `code` to a sentence and renders it as text in
an assertive alert (not colour alone).

## Consequences

- G3, the one genuine missing admin write-seam, now exists with an agreed result shape, so wiring the Supabase
  body is a body swap behind a fixed signature, not a design exercise.
- Publishing is enforced as a distinct, gated human step consistent with the six-status lifecycle; the engine
  cannot publish a non-verified record, publish past a block, publish an AI-populated record without a human
  acknowledgement, or overwrite a concurrently-changed record.
- The reconciliation backlog (ADR-0066) now has only Phase-2/3-blocked items (G2, G4, G7) and the owner-gated
  item (G8) left; all three unblocked "adopt now" items plus the one unblocked "build now" item (G3) are done.

## Considered alternatives

- **Extend `reviewWorkspace` to also publish.** Rejected: it would collapse the two distinct human steps the
  lifecycle keeps separate (§1) and overload one seam with two governance models; `statusForDecision` is
  deliberately incapable of yielding `published`.
- **Wait for Phase 2 to build publishing.** Rejected: the §8.3 contract is accepted and unblocked, and leaving
  the seam absent is exactly the "genuine missing piece" ADR-0066 flagged — the Supabase body would then have
  no admin-side result shape to bind to.
- **Enforce `record_is_cited` / `restore_window_passed` now.** Rejected: neither is derivable from the list
  projection (citations and the window policy are Phase 2); guessing them would be fabricated governance.
  Reserved in the vocabulary and documented instead.
