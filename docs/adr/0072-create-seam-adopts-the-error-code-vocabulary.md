# 0072. The create-politician seam adopts the §8.4 error-code vocabulary

Date: 2026-12-17

## Status

**Accepted** — the second roll-out step of [ADR-0069](0069-fixed-error-code-vocabulary-replaces-ad-hoc-error-prose.md)
Decision 4, which names `createPolitician.createPoliticianDraft` explicitly ("a create/write seam bound to the
`create_*` family — `not_authorised` / `required_fields_missing` are its natural codes; its `duplicate` arm
stays a distinct arm, like `version_conflict`"). Follows [ADR-0071](0071-review-seam-adopts-the-error-code-vocabulary.md)
(the reviewer seam, the first roll-out step). No new vocabulary; this applies the G6 owner module
(`recordErrorCodes.ts`) and the shared sentence table (`recordErrorMessages.ts`) to the create seam. Depends on
nothing from the plan owner — the §8.4 set is an *accepted* part of the Phase 2 record framework
([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md)).

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — §8.4 fixed error codes mapped to sentences.

## Context

[ADR-0054](0054-politician-create-write-seam-and-duplicate-detection.md) built the create seam
(`createPoliticianDraft`) with the pre-G6 failure arm `{ status: "error"; message: string }` — ad-hoc prose.
G6 (ADR-0069) replaced that shape on the canonical save seam and tracked the create seam as a named roll-out
target. This change makes that swap.

The create seam has FOUR result arms, and the distinction between two of them is the point of this change:

- **`invalid`** — per-field validation errors (empty name, bad source URL, missing LGA). Input-shaped; stays
  the field-level arm. **Not** §8.4.
- **`duplicate`** — a strong/exact duplicate was found; the arm carries the matched records the compare panel
  renders (Open existing / Create anyway). This stays its **own distinct arm**, NOT an `error` code —
  exactly as `version_conflict` is its own arm (ADR-0067), because it carries a payload the UI needs and is a
  normal branch of the flow, not a failure. Folding it into a bare `error` code would throw away the matches.
- **`write-path-pending`** — validated and de-duplicated; nothing persisted yet (Phase 2).
- **`error`** — the generic write/transition failure arm. The Phase 2 `create_*` backend raises a §8.4 code
  here: `not_authorised` (the caller may not create), `required_fields_missing` (a server-side re-raise), or
  `not_found`. **This is the only arm this change touches.**

As with every seam, the pure function still returns only `invalid` / `duplicate` / `write-path-pending`; the
`error` arm is the deferred Phase 2 body's failure shape, adopted now so no caller changes when the body lands.

## Decision

1. **The create `error` arm carries a §8.4 code.** `CreateResult`'s error arm becomes
   `{ status: "error"; code: ErrorCode }` (was `message: string`), importing `ErrorCode` from the G6 owner
   module `recordErrorCodes.ts`. No new codes.

2. **The `duplicate` arm is left untouched.** It keeps its `matches` payload and stays a distinct arm. This
   is recorded so the asymmetry (one failure-shaped arm adopts the code, one payload-carrying arm does not) is
   read as deliberate, not as an incomplete conversion.

3. **The UI maps the code through the shared table.** `CreatePolitician` imports `errorSentence` and renders
   `errorSentence(outcome.code)` into the form error, so the browser shows the shared sentence for the same
   failure as every other seam — never a raw code.

4. **The thrown-rejection backstop stays a neutral sentence.** The form's `catch` already sets the generic
   `CREATE_POLITICIAN.error` copy ("Something went wrong … please try again") and re-enables submit — an
   honest neutral message for an unknown throw, never coerced into a specific §8.4 code. Because the form error
   is a single string set by either path, no separate `threw` flag is needed here (unlike the review/publish
   seams, whose result objects made a flag the cleaner split); the behaviour is the same — a throw never
   borrows a code's sentence.

## Consequences

- A create write failure now reads identically to the same failure in the profile, publish, and review seams
  — the §8.4 "one sentence per code, everywhere" property now holds across four seams.
- The browser cannot show a raw code or backend string from a create failure: the closed set + typed table +
  guard make an unknown code non-renderable.
- The `duplicate` compare flow is unchanged — this change does not touch it, so the duplicate-detection and
  "Create anyway" behaviour (ADR-0054) is unaffected.
- The change is small and self-contained: the service arm's type, the UI's one mapping line, and the mocked
  error-arm test. No record-literal or persistence fallout (the `error` arm is deferred).
- The roll-out backlog shrinks to three: `promisesEditor`, `positionsEditor`, `timelineEditor`, and
  `channelsEditor` remain on `message: string` (the editor family), each its own gated change. This
  asymmetry is intended and tracked (ADR-0069 Decision 4).

## Considered alternatives

- **Fold `duplicate` into an `error` code.** Rejected: the duplicate arm carries the matched records the
  compare panel needs and is a normal branch, not a failure; a bare code would lose the payload. It stays a
  distinct arm, mirroring `version_conflict`.
- **Introduce a create-specific error code.** Rejected: the closed §8.4 set already names the create
  failures (`not_authorised`, `required_fields_missing`, `not_found`); a bespoke code forks the vocabulary.
- **Add a `threw` flag like the review/publish seams.** Rejected as unnecessary here: the create form surfaces
  its error as a single `formError` string, so the `catch` setting the neutral generic and the `error` arm
  setting the mapped sentence already keep the throw from borrowing a code — a flag would add state without
  changing behaviour.
- **Keep `message: string`.** Rejected: that is the ad-hoc prose G6 removes; strings cannot be mapped or
  localised in one place, and a raw backend string could leak.
