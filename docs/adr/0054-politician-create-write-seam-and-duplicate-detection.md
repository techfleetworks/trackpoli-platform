# 0054. Create politician defines the write seam and ships duplicate detection; persistence is deferred

Date: 2026-12-11

## Status

Accepted. Extends [ADR-0052](0052-admin-record-projection-distinct-from-public-projection.md)'s
fixtures-now / Supabase-view-later seam from the read side to the **write** side, and reuses the detail
route and shared form primitives from [ADR-0053](0053-politician-detail-shell-grouped-ia-and-overview-seam.md).

## Context

Epic 6's admin build spec (§4.2) asks for the Create politician form: required `full_name`, `office`,
`constituency`/`state`/`lga`, `pronoun` (defaults they/them), and a `primary source`; it "saves as draft"
and "runs duplicate detection (§4.9) before save". §4.9 wants a match on `full_name` + `office` (plus
fuzzy) against existing records, offering **Open existing** / **Create anyway**; the DB's own uniqueness
key is `(full_name, office, constituency)` (§2).

Two forces collide:

1. **Persistence does not exist yet, and it is not ours to build here.** The admin write/workflow path
   (actually saving a draft to Supabase, with RLS inserts and the audit log) is **Phase 2** of the build
   plan, which the teammate's hand-off assigns to the project owner to build *after* the politician-profile
   screens. Building a real Supabase insert now would preempt Phase 2 and duplicate decisions that belong
   there.
2. **A form whose "Save" silently does nothing is a lie.** PR 1 and PR 2 were careful never to ship a
   control the screen cannot honour. A create form that claims success without saving is exactly that.

But the **valuable, self-contained** parts of §4.2/§4.9 — field validation and duplicate detection — need
no database at all. Duplicate detection runs against the existing projection; validation is pure.

## Decision

1. **Define the write seam now; defer its implementation.** Add `createPoliticianDraft(input, { force })`
   as the single async entry point the form calls, mirroring ADR-0052's read seam: the **signature is the
   contract**, and the Supabase-backed body replaces the current one in Phase 2 with no UI change. Until
   then it validates, runs the duplicate guard, and on a clean pass returns a `write-path-pending` result
   instead of persisting. It is `async` from day one so the DB implementation does not change any call site.

2. **Validation and duplicate detection are authoritative in the service, not the UI.** `validateCreateInput`
   (pure) and `findLikelyDuplicates` (pure, in its own `duplicateDetection.ts`) hold the rules; the form
   renders their results. `createPoliticianDraft` runs **both** server-side so a caller cannot skip the
   duplicate guard (defense in depth). Fuzzy matching uses normalized strings + an optimal-string-alignment
   distance (Levenshtein + adjacent transposition) so a two-letter name typo still matches; thresholds are
   named constants with a documented rationale, classified `exact` / `strong` / `possible`.

3. **The UI is honest about what happened.** On a clean submit the screen shows a "Draft validated — not
   saved yet" notice that names the Phase 2 write path, rather than a success toast
   (`skeptical-audit`: never claim an effect that did not occur). On a strong/exact duplicate it shows the
   compare panel (Open existing → the detail route / Create anyway → re-submit with `force`).

## Consequences

**Good:** the hard, reusable logic (§4.9 duplicate detection, §4.2 validation) ships now, fully unit-tested
and independent of React and of the database; Phase 2 only has to implement one seam body to make the form
persist; the duplicate guard cannot be bypassed because it lives in the seam; the form exercises the whole
create flow end-to-end (validated by a browser pass), so Phase 2 inherits a proven UI. Pronoun defaults to
they/them and is a deliberate field, never inferred (CLAUDE.md / §2).

**Costs / trade-offs:** the create form cannot actually persist a record yet — accepted, because the
alternative (a fake save, or a session-only store that loses data on refresh and diverges from the
Supabase model) is worse, and persistence is explicitly Phase 2's job. The duplicate thresholds are a
judgment call; they are tested with representative cases but may need tuning against real data (a named
limitation). An exact `(name, office, constituency)` match is treated as a strong signal, not a hard block
— §4.9 deliberately lets a human "Create anyway", because two distinct people can share all three.

**Alternatives rejected:** (a) build the real Supabase write now — preempts Phase 2 and its RLS/audit
decisions; (b) a client-side/session store so "Save" appears to work — loses data on refresh and misleads;
(c) put validation/dedupe in the component — buries testable domain logic in the view and lets a future
caller skip the guard.
