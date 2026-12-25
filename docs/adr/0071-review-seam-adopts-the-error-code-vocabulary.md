# 0071. The reviewer-workspace seam adopts the §8.4 error-code vocabulary

Date: 2026-12-17

## Status

**Accepted** — the first roll-out step of [ADR-0069](0069-fixed-error-code-vocabulary-replaces-ad-hoc-error-prose.md)
Decision 4 ("the other §8.3-bound seams adopt the `code` arm as fast-follow PRs … reusing `recordErrorCodes.ts`
\+ `ERROR_SENTENCES` … the `reviewWorkspace` transitions (where `invalid_transition` is the natural code)").
No new vocabulary is introduced; this applies the owner module and sentence table established in
[ADR-0069](0069-fixed-error-code-vocabulary-replaces-ad-hoc-error-prose.md) (G6) to the reviewer seam. It
depends on nothing from the plan owner — the §8.4 set is an *accepted* part of the Phase 2 record framework
([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md)).

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — §8.4 fixed error codes mapped to sentences.

## Context

[ADR-0063](0063-reviewer-workspace-checklist-verify-not-publish.md) built the reviewer seam
(`submitReview`) with the pre-G6 failure arm `{ status: "error"; message: string }` — ad-hoc prose. G6
(ADR-0069) replaced that shape on the canonical save seam (`profileEditor`) with `{ status: "error"; code:
ErrorCode }` and tracked the remaining §8.3-bound seams as a mechanical roll-out. The reviewer seam is one of
them, and the natural first: it is the closest sibling to the publishing seam (ADR-0070) G3 just built, and
its transition guard (`awaiting_review` → verified/needs_correction/rejected) maps onto a §8.4 code directly.

The same three-layer boundary from ADR-0069 holds and is unchanged here:

- **Field / decision validation** — the reviewer seam's `invalid` arm (reviewer identity missing, checklist
  not complete, missing note on a return/reject). These are input-shaped and stay in `invalid`. **Not** §8.4.
- **Optimistic-locking conflict** — not surfaced by this seam (a review decision is not a stale-save edit);
  no `version_conflict` arm here.
- **Write / transition / operational failure** — the generic `error` arm. The Phase 2 write path (the
  `reviews` row + the status transition + the audit log) raises a §8.4 code here: `invalid_transition` (the
  record left `awaiting_review` between load and submit), `not_authorised` (the caller is not a reviewer), or
  `not_found` (the record was removed). This is the only arm this change touches.

As with every other seam, the pure function still returns only `invalid` / `write-path-pending`; the `error`
arm is the deferred Phase 2 body's failure shape, adopted now so no caller changes when the body lands.

## Decision

1. **The review `error` arm carries a §8.4 code.** `SubmitReviewResult`'s error arm becomes
   `{ status: "error"; code: ErrorCode }` (was `message: string`), importing `ErrorCode` from the G6 owner
   module `recordErrorCodes.ts`. No new codes; the closed set already covers the reviewer's transition
   failures (`invalid_transition`, `not_authorised`, `not_found`).

2. **The UI maps the code through the shared table.** `ReviewWorkspace` imports `errorSentence` from
   `recordErrorMessages.ts` and renders `errorSentence(outcome.code)`, so the reviewer sees the same sentence
   for the same failure as every other seam — never a raw code or a backend string.

3. **An unexpected throw is not coerced into a code.** The component's `catch` sets a UI-local `threw` flag
   and shows a neutral sentence (`REVIEW_WORKSPACE.result.unexpected`), rather than fabricating a specific
   §8.4 code it cannot know (the same fix applied to the publishing seam in ADR-0070). A thrown exception is
   an operational failure of unknown cause; labelling it `invalid_transition` would mislead. The typed
   `SubmitReviewResult` union is kept pure — the generic-failure concern lives in the UI, not the contract.

4. **Copy follows the code.** `reviewWorkspaceMessages.ts` drops `result.errorPrefix` (the ad-hoc
   "could not be recorded: " + message concatenation, now unreachable) and adds `result.unexpected` for the
   throw path. The §8.4 sentences themselves live only in the shared `ERROR_SENTENCES` table.

## Consequences

- A review transition failure now reads identically to the same failure in the profile and publish seams —
  the §8.4 "one sentence per code, everywhere" property now holds across three seams, not one.
- The browser cannot show a raw code or backend string from a review failure: the closed set + typed table +
  guard make an unknown code non-renderable, exactly as on the canonical seam.
- The change is small and self-contained: the service arm's type, the UI's mapping + throw flag, and the copy
  file. No record-literal or persistence fallout (the `error` arm is deferred).
- The roll-out backlog shrinks by one: `createPolitician`, `promisesEditor`, `positionsEditor`,
  `timelineEditor`, and `channelsEditor` remain on `message: string` and are the next fast-follow steps,
  each its own gated change. This asymmetry is intended and tracked (ADR-0069 Decision 4), not incomplete
  adoption.

## Considered alternatives

- **Introduce a review-specific error code.** Rejected: the closed §8.4 set already names the reviewer's
  transition failures (`invalid_transition`, `not_authorised`, `not_found`); adding a bespoke code would
  fork the vocabulary the whole point of G6 unifies.
- **Coerce an unexpected throw into `invalid_transition`.** Rejected (this is exactly the ADR-0070 L1
  finding): a thrown exception has unknown cause, so a specific code is a false claim. A neutral UI sentence
  is honest and keeps the typed contract clean.
- **Keep `errorPrefix` + `message`.** Rejected: that is the ad-hoc prose G6 removes; strings cannot be mapped
  or localised in one place, and a raw backend string could leak.
- **Wait and convert all remaining seams in one PR.** Rejected: one seam at a time, each fully gated, matches
  how G1/G5/G6/G3 landed and keeps each review's matrix small and complete.
