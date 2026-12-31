# 0073. The promises editor adopts the §8.4 error-code vocabulary

Date: 2026-12-17

## Status

**Accepted** — the third roll-out step of [ADR-0069](0069-fixed-error-code-vocabulary-replaces-ad-hoc-error-prose.md)
Decision 4 ("the other §8.3-bound seams adopt the `code` arm … `promisesEditor`, `positionsEditor`,
`timelineEditor`, `channelsEditor`"). Follows [ADR-0071](0071-review-seam-adopts-the-error-code-vocabulary.md)
(reviewer seam) and [ADR-0072](0072-create-seam-adopts-the-error-code-vocabulary.md) (create seam). The
promises editor is the **first of the claim-editor family** ([ADR-0056](0056-promises-editor-per-claim-trust-and-publish-rules.md)),
whose per-claim shape positions / timeline / channels reuse — so this change also fixes the error-arm shape
those three siblings will copy in their own roll-out steps. No new vocabulary; applies the G6 owner module and
shared sentence table. Depends on nothing from the plan owner — the §8.4 set is an *accepted* part of the
Phase 2 record framework ([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md)).

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — §8.4 fixed error codes mapped to sentences.

## Context

[ADR-0056](0056-promises-editor-per-claim-trust-and-publish-rules.md) built the promises editor seam
(`savePromisesDraft`) with the pre-G6 failure arm `{ status: "error"; message: string }` — ad-hoc prose. G6
(ADR-0069) replaced that shape on the canonical save seam and tracked this editor family as a named roll-out
target. This change makes the swap on the promises seam.

The seam's three result arms and the boundary between them (unchanged by this change) are:

- **`invalid`** — per-row, per-field validation errors (`required` text, `bad-url` source), keyed by row id.
  Input-shaped; stays the field-level arm. **Not** §8.4.
- **`write-path-pending`** — the rows validated; nothing persisted yet (the Phase 2 Supabase save re-enters the
  record into `awaiting_review` and writes the audit log).
- **`error`** — the generic write/transition failure arm. The Phase 2 save raises a §8.4 code here
  (`not_authorised`, `required_fields_missing`, `not_found`). **This is the only arm this change touches.**

Note the distinct, unrelated concept kept out of §8.4: `publishBlockers` / `isPublishable` return a row's
*readiness* reasons (`no-text`, `no-source`, `source-undated`, `unavailable`) — these are a per-row publish-UI
signal with their own copy table, not a save-failure code, and are left entirely alone.

As with every seam, the pure function still returns only `invalid` / `write-path-pending`; the `error` arm is
the deferred Phase 2 body's failure shape, adopted now so no caller changes when the body lands.

## Decision

1. **The promises `error` arm carries a §8.4 code.** `SavePromisesResult`'s error arm becomes
   `{ status: "error"; code: ErrorCode }` (was `message: string`), importing `ErrorCode` from the G6 owner
   module `recordErrorCodes.ts`. No new codes.

2. **The UI maps the code through the shared table.** `PromisesEditor` imports `errorSentence` and renders
   `errorSentence(outcome.code)` into the form error, so the browser shows the shared sentence — never a raw
   code.

3. **The thrown-rejection backstop stays a neutral sentence.** The form's `catch` keeps setting the generic
   `PROMISES_EDITOR.error` copy and re-enables save in `finally` — an honest neutral message for an unknown
   throw, never coerced into a specific §8.4 code. As in the create seam (ADR-0072), the form surfaces its
   error as a single `formError` string, so no separate `threw` flag is needed: the `catch` sets the generic
   and the `error` arm sets the mapped sentence, and a throw never borrows a code's sentence.

4. **The readiness signal is untouched.** `publishBlockers` / `isPublishable` and `PUBLISH_BLOCKER_COPY` keep
   their own vocabulary; they are a publish-readiness hint, not a §8.4 save-failure code, and conflating them
   would be wrong.

## Consequences

- A promises save failure now reads identically to the same failure in the profile, publish, review, and
  create seams — the §8.4 "one sentence per code, everywhere" property now holds across five seams.
- The browser cannot show a raw code or backend string from a promises save failure: the closed set + typed
  table + guard make an unknown code non-renderable.
- Because the promises editor is the shape the positions / timeline / channels editors copy, their roll-out
  steps are now a near-mechanical repeat of this one (same arm, same UI mapping line, same neutral backstop).
- The change is small and self-contained: the service arm's type, the UI's one mapping line, and a new
  error-arm test. No record-literal, persistence, or readiness-signal fallout.
- The roll-out backlog shrinks to three: `positionsEditor`, `timelineEditor`, `channelsEditor` remain on
  `message: string`. This asymmetry is intended and tracked (ADR-0069 Decision 4).

## Considered alternatives

- **Fold the readiness blockers into §8.4 codes.** Rejected: `no-text` / `no-source` / `source-undated` /
  `unavailable` are a per-row publish-UI signal, not a save/transition failure; they have their own copy table
  and belong to the editor, not the closed backend code set.
- **Introduce a promises-specific error code.** Rejected: the closed §8.4 set already names the save failures;
  a bespoke code forks the vocabulary G6 unifies.
- **Add a `threw` flag like the review/publish seams.** Rejected as unnecessary (same reasoning as ADR-0072):
  a single `formError` string already keeps a throw from borrowing a code.
- **Keep `message: string`.** Rejected: ad-hoc prose cannot be mapped or localised in one place, and a raw
  backend string could leak.
