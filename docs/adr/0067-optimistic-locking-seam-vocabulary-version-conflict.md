# 0067. Optimistic-locking seam vocabulary (version / version_conflict), proven on the profile editor

Date: 2026-12-16

## Status

**Accepted** — implements gap **G1** of [ADR-0066](0066-reconcile-admin-write-seams-with-phase-2-record-framework-contract.md),
which marked G1 "adopt now — none; framework rule is decided." The optimistic-locking rule is an
*accepted* part of the Phase 2 Record Framework ([ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md),
key design rule 5 / NFR2-S6), not a Phase 2 proposal, so adopting it in the seam does not depend on the
plan owner's confirmation. Builds on [ADR-0054](0054-politician-create-write-seam-and-duplicate-detection.md) (the write-seam
pattern) and [ADR-0052](0052-admin-record-projection-distinct-from-public-projection.md) (admin vs public
projection).

Source of the contract: `~/Projects/TrackPoli working files/docs/admin-build-plan/phase-2-plan-record-framework-parties-sources.md` <!-- link-check:ignore -->
(Giuliana, 2026-12-07) — key design rule 5 ("A save sends the version it read; if it is out of date the
function returns `version_conflict` and the screen offers a merge prompt, and nothing is overwritten"),
rule 6 (ticks and flags do not change the version), and §8.3 `save_record(id, version, …) → new version` /
§8.4 code `version_conflict`.

## Context

The admin write-seams (ADR-0054) validate for real but defer persistence, returning `"write-path-pending"`
behind a signature the Phase 2 Supabase body will replace. The Phase 2 contract makes a `version` number
**mandatory on every record and every write**: a save carries the version the screen read; if the stored
version has moved on, the write is refused with `version_conflict` and nothing is overwritten (lost-update
prevention — the classic optimistic-locking rule). ADR-0066's seam inventory found that **no seam carried
`version` and none had a `version_conflict` arm** (gap G1): the result unions and the editor UI were not
built for concurrency at all. Retrofitting that across every seam and every editor UI *after* the Supabase
body lands means a result-shape change rippling through callers under time pressure — exactly the retrofit
the write-seam pattern exists to avoid.

What can honestly be done before persistence exists, and what cannot:

- The **rule** (a save is stale when the version the screen read ≠ the latest stored version) is a pure,
  total comparison. It can be implemented and tested now.
- The **detection** needs the latest stored version, which only the datastore knows. Pre-Phase-2 there is
  no store, so the seam cannot *fetch* a conflicting version — but it can *accept* one and apply the rule,
  so the seam is genuinely conflict-aware (not just conflict-typed), and the Phase 2 body supplies the
  fetched latest with no signature change.

This is the first optimistic-locking adoption, so it also has to **fix the shared vocabulary** the other
save seams (promises, positions, timeline, channels, and the review-workspace transitions) reuse, the same
way `profileEditor` fixed the save-seam shape for the claim editors.

## Decision

1. **One owner of the rule.** Add `src/services/politicians/recordVersion.ts` as the single owner of the
   optimistic-locking vocabulary: the `RecordVersion` type, the shared `VersionConflict` result arm
   (`{ status: "version_conflict"; baseVersion; latestVersion }`), and the pure rule functions
   `hasVersionConflict(base, latest)` and `nextVersion(base)`. Every save/transition seam imports this
   rather than re-deriving the comparison — the seams and the UI depend down onto it, never re-implement it.

2. **`version` is a real record field.** Add `readonly version: RecordVersion` to `PoliticianRecord`
   (`records.version`, ADR-0051) and to every admin fixture. The public projection does **not** carry it —
   only the admin edit path needs a version to send. Ticks and flags never bump it (rule 6); create mints a
   new record and takes no version.

3. **Prove it on the canonical save seam (`profileEditor.saveProfileDraft`).** Its signature becomes
   `(input, baseVersion, latestVersion = baseVersion)`; the result union gains the shared `VersionConflict`
   arm; the `write-path-pending` payload carries `baseVersion` and the `nextVersion` a successful write
   will store. Order is validate → conflict-check → pending (an invalid draft never reports a conflict). The
   default `latestVersion = baseVersion` means the single-editor fixture flow never conflicts; the Phase 2
   body passes the fetched latest to exercise the rule.

4. **Build the editor UI for the conflict from the start.** `ProfileEditor` sends the version it read
   (`record.version`) and handles the `version_conflict` arm with a distinct, assertive notice (`role=alert`
   via the destructive `Alert`) that states nothing was saved and nothing was overwritten. The full
   side-by-side merge prompt (keep-theirs / keep-mine) is the §8.4 "conflict prompt" and is deferred to the
   Phase 2 write path; the honest interim is to refuse silently-losing the edit and tell the editor why.

   **Phase 2 wiring obligation (lost-update trap).** Because `latestVersion` defaults to `baseVersion`,
   a UI that forgets to supply the fetched latest gets *silent no-conflict* behaviour — the exact
   lost update this rule prevents. When the Supabase body lands it MUST pass the freshly-fetched stored
   version as `latestVersion`, and a test must assert a caller supplies it. Until then no automated check
   can catch the omission (there is no store to fetch from), so this is recorded as a required Phase-2
   checklist item, not an enforced gate (judge-arch F1, 2026-12-16).

5. **Roll-out, tracked not silent.** The remaining save seams (`promisesEditor`, `positionsEditor`,
   `timelineEditor`, `channelsEditor`) and the review-workspace transitions (`verify_record` /
   `request_correction` / `reject_record`, which also take a `version`) adopt the same `recordVersion`
   vocabulary as fast-follow PRs. They are mechanical repeats of the pattern proven here; `recordVersion.ts`
   already exists for them to import.

## Consequences

- The admin profile edit path is now forward-compatible with Phase 2 optimistic locking without waiting for
  the Supabase body: the result shape, the UI branch, and the rule are all in place, so wiring the DB write
  is a body swap, not a caller/UI change.
- Adding a required `version` to `PoliticianRecord` touched every fixture and every test that builds a
  record literal (mechanical, compiler-driven). This is the cost of making `version` a real invariant rather
  than an optional afterthought — the plan requires every record to have one.
- The rule lives in exactly one place (`recordVersion.ts`), so the four not-yet-adopted seams get concurrency
  safety by importing it, not by re-deriving the comparison (no drift between seams).
- The interim conflict UI is honest but partial: it prevents a lost update and explains it, but does not yet
  let the editor merge. That merge prompt is correctly scoped to Phase 2, when there is a stored latest
  version to diff against.

## Considered alternatives

- **Type-only arm (add `version_conflict` to the union, never produce it).** Rejected: a result arm the
  seam can never return is untestable and invites a UI branch that is never exercised. Accepting a
  `latestVersion` and applying the real rule makes the seam genuinely conflict-aware and the UI branch real.
- **Thread `version` through all five editors + review transitions in one PR.** Rejected for this change:
  proving the vocabulary on the canonical `save_record` seam first (as the project proves every pattern on
  one slice) keeps the PR reviewable; the roll-out is mechanical once the owner module exists.
- **A hard page reload on conflict.** Rejected: it discards the editor's unsaved input, contradicting
  "review the differences before saving." The merge prompt (Phase 2) is the right resolution; until then the
  notice refuses the lost update without destroying the edit.
- **Carry `version` on `ProfileDraftInput` instead of a separate parameter.** Rejected: the version is a
  property of the *record being saved against*, not of the draft's field values; `draftFromRecord` builds
  the field draft, and the version is read from `record.version` at save time, so it is a save argument.
