# 0069. A fixed §8.4 error-code vocabulary replaces ad-hoc error prose in the write seams

Date: 2026-12-16

## Status

**Accepted** — implements gap **G6** of [ADR-0066](0066-reconcile-admin-write-seams-with-phase-2-record-framework-contract.md)
(Decision 2, "adopt the fixed §8.4 error-code vocabulary … none blocked"). The §8.4 code set is an *accepted*
part of the Phase 2 record framework ([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md)),
so adoption does not depend on the plan owner. Follows the adopt-the-vocabulary-now pattern of
[ADR-0067](0067-optimistic-locking-seam-vocabulary-version-conflict.md) (G1) and
[ADR-0068](0068-value-origin-enum-replaces-ai-populated-boolean.md) (G5).

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — §8.4 fixed error codes mapped to sentences.

## Context

Every save/transition seam's failure arm is `{ status: "error"; message: string }` carrying **ad-hoc human
prose**. The Phase 2 plan instead defines ONE closed set of **error codes** (§8.4) that every database
function raises, each mapped to a plain-language sentence server-side, "so the browser never sees a raw
message" (ADR-0066 Decision 2). An ad-hoc `message: string` means each seam (and each caller) invents its own
wording for the same failure, the wording cannot be mapped or localised in one place, and a raw backend
string could leak to the browser. The fixed code set makes a failure a *value* the UI maps to copy.

Three layers must stay distinct, and only one is this change's target:

- **Field validation** — per-field tokens (`"required"`, `"bad-url"`, …) surfaced by the `invalid` arm. Not
  §8.4; stays as is.
- **Optimistic-locking conflict** — surfaced by its own `version_conflict` result arm (ADR-0067), not the
  generic `error` arm, though `version_conflict` is listed in §8.4.
- **Write / transition / operational failure** — the generic `error` arm. *This* is where the §8.4 code
  replaces the ad-hoc message.

A scope boundary from ADR-0066: the §8.4 set is the **Phase 2 Parties/Sources** code set and maps cleanly to
the §8.3-bound save and transition seams. The later-phase seams — bulk operations (Phase 6), CSV import
(Phase 6), AI-populate (Phase 7) — raise their own *dynamic* messages (a parse error, an allowlist list) that
are not §8.4 codes; forcing them into this set would be wrong. They keep their current `message` arm until
their phase defines its codes.

## Decision

1. **One owner of the code set.** Add `src/services/politicians/recordErrorCodes.ts` as the single owner of
   the closed `ErrorCode` union (the 18 §8.4 codes), the `ERROR_CODES` value array (the source of truth for
   the set), and the `isErrorCode` runtime guard. The vocabulary is complete (it includes `version_conflict`
   and the validation-adjacent codes) so the one sentence table serves every surfacing path, even though a
   given code may be surfaced by a dedicated arm.

2. **Code → sentence lives in the feature layer.** Add `src/features/politicians/recordErrorMessages.ts`
   with `ERROR_SENTENCES: Record<ErrorCode, string>` (the §8.4 table) and `errorSentence(code)`. Copy lives in
   the feature layer, never in the service or `ui/` primitives. The `Record<ErrorCode, string>` type makes a
   missing sentence a compile error, and a completeness test proves every code resolves to non-empty prose.

3. **The `error` arm carries a code, proven on the canonical save seam.** `profileEditor.saveProfileDraft`'s
   `error` arm becomes `{ status: "error"; code: ErrorCode }` (was `message: string`); `ProfileEditor` maps
   `errorSentence(outcome.code)` into the form error, so the browser shows the sentence, never the raw code.
   As with the deferred write path, the body does not return `error` yet; the Phase 2 body returns a code and
   the UI already handles it (no caller change).

4. **Roll-out, tracked not silent.** The other §8.3-bound seams adopt the `code` arm as fast-follow PRs,
   reusing `recordErrorCodes.ts` + `ERROR_SENTENCES`: `createPolitician.createPoliticianDraft` (§4.2, a
   create/write seam bound to the `create_*` family — `not_authorised` / `required_fields_missing` are its
   natural codes; its `duplicate` arm stays a distinct arm, like `version_conflict`), `promisesEditor`,
   `positionsEditor`, `timelineEditor`, `channelsEditor`, and the `reviewWorkspace` transitions (where
   `invalid_transition` is the natural code). The later-phase seams (bulk, CSV import, AI-populate) are
   **out of scope**: their dynamic prose is Phase 6/7 territory and is not a §8.4 code.

## Consequences

- A write/transition failure is now a typed value the UI maps to copy in one place, so the same failure reads
  the same way everywhere and can be localised or reworded once — the point of §8.4.
- The browser cannot show a raw backend string or an unmapped code: the closed set + the typed table + the
  guard make an unknown code non-renderable (it fails the type, the completeness test, or the guard).
- This change is small and self-contained (the `error` arm is deferred, so no record-literal fallout like G1/
  G5): the owner module, the sentence table, the profile seam's arm, and its UI. The breadth is in the
  roll-out, which is mechanical.
- A deliberate asymmetry remains: later-phase seams still carry `message: string`. This is intended (their
  codes are not defined until their phase) and recorded here so it is not read as incomplete adoption.

## Considered alternatives

- **Keep `message: string`, standardise the wording.** Rejected: strings cannot be exhaustively mapped,
  localised, or guaranteed non-raw in one place; the plan's whole point is a closed code set.
- **Force bulk / CSV / AI-populate errors into §8.4 codes too.** Rejected: those are Phase 6/7 operations with
  their own error shapes (dynamic parse/allowlist messages); §8.4 is the Phase 2 Parties/Sources set, and
  mis-coding them would assert a contract that does not exist yet.
- **Put the sentence table in the service.** Rejected: copy belongs in the feature layer (the service owns the
  codes, the UI owns the prose); the service staying copy-free keeps it Node-testable and localisation-ready.
- **Roll out to all §8.3-bound seams in one PR.** Rejected for this change: prove the vocabulary on the
  canonical save seam first (as G1/G5 did); the roll-out is a mechanical repeat once the owner + table exist.
