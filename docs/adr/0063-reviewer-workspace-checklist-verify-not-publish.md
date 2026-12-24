# 0063. The reviewer workspace is a seam that gates Verify on the checklist, captures reviewer identity, and never publishes (§4.12)

Date: 2026-12-15

## Status

Accepted. Applies the write-seam pattern (ADR-0054–0062) to the reviewer workspace (§4.12, acceptance 6.6),
under the six-status lifecycle (ADR-0051) in which **verify and publish are two distinct human actions**.

## Context

§4.12 asks for a reviewer workspace where a reviewer works a **verification checklist** against the changed
claims and records one of three decisions — **Verify / Needs correction / Reject** — with their **identity
captured** (6.6.1). The checklist (6.6.1) is five items: source attached + dated; claim matches source;
fact/opinion marked; no unresolved conflict; pronoun/gendered copy correct. The data model (§2) is a `reviews`
row (`reviewer_id`, `change_set_id`, `decision enum(approved|rejected|needs_correction)`, `checklist jsonb`).

Forces:

- **Verify is not publish.** Under ADR-0051 the lifecycle is `draft → awaiting_review → verified → published`,
  and §1/§4.12 are explicit that **verify (`awaiting_review → verified`) and publish (`verified → published`)
  are separate human steps**. The earlier five-state draft folded them into one button; this is the mistake the
  six-status model exists to prevent. A reviewer verifying a record must NOT make it public.
- **The checklist is a gate, not decoration.** §4.12: "Verify is disabled until every checklist item passes
  (and until conflicts are explicitly resolved)." A disabled button alone is not enough — the rule must be
  enforced where the decision is applied, or a direct caller (or the Phase 2 backend) could bypass it.
- **Conflicts are never auto-resolved (§6.6.2).** A record with an unresolved source conflict must be blocked
  from verifying until a human resolves it; the system must not quietly pass it.
- **The write path is Phase 2.** Persistence (the `reviews` row, the status transition, the audit log) is
  deferred like every editor so far. A workspace that claimed to have verified/published a record would be a
  lie (skeptical-audit).
- **Reviewer identity must be captured (6.6.1).** The decision is recorded against a named person.

## Decision

1. **A pure `reviewWorkspace.ts` service owns the governance; the UI depends down onto it.**
   - `REVIEW_CHECKLIST` is the fixed five-item set; `deriveChecklistSignals(record)` pre-computes a per-item
     **signal** from the record projection: the two machine-derivable items — `sourceAttachedDated` (≥1 source
     AND a last-checked date) and `noUnresolvedConflict` (`hasSourceProblem` marks an unresolved conflict) —
     are `ok` or **`blocked`**; the other three are `manual` (human judgment). A blocked item cannot be
     affirmed, so a missing dated source or an unresolved conflict gates Verify.
   - `canVerify(record, checklist)` is true only when **every** item is affirmed **and no item is blocked**. It
     is enforced in `submitReview` for a `approved` decision, not only in the button (defense in depth).
   - `statusForDecision(decision)` returns `Extract<RecordStatus, "verified" | "needs_correction" |
     "rejected">` — it **cannot** return `published`. This is the single owner of the decision→status map, so
     verifying can never publish, by type.
   - `submitReview(record, input)` is the async seam. It requires the record be `awaiting_review`, requires a
     non-empty **reviewer identity** (captured into the recorded review), gates `approved` on `canVerify`, and
     requires a **note** for `needs_correction`/`rejected`. On a clean pass it returns `write-path-pending` with
     the recorded review (including the resulting status and the reviewer) WITHOUT writing. Persistence (the
     `reviews` row + the transition + the audit log) is Phase 2; `error` is its failure arm.
   - `reviewQueue(records)` is the pure awaiting-review filter.

2. **The workspace (canvas "NEW · Reviewer checklist") is honest.** A queue of awaiting-review records; the
   selected record's checklist with per-item signals (a blocked item is disabled with a visible reason); three
   decisions with the reviewer's name shown; Verify disabled until `canVerify`; and a result that says the
   decision was recorded but **nothing is saved yet** and **verifying never publishes** — it never claims a
   record was verified or made public.

## Consequences

- **Good:** verify-is-not-publish is enforced *by type* (the decision→status map cannot yield `published`); the
  checklist gate and the conflict block live in one pure place the Phase 2 backend reuses; reviewer identity is
  required and captured; the workspace never fakes a verification.
- **Cost / trade-off:** the two auto-derivable checklist signals read the *list projection* (`sourceCount`,
  `lastCheckedAt`, `hasSourceProblem`), not the full per-claim change-set — so "matches source" and
  "fact/opinion marked" remain human attestations rather than machine-checked. That is honest; machine-checking
  them needs the Phase 2 claim-level data.
- **Deferred:** the `reviews` write, the status transition, the audit-log entry, and the separate **publish**
  step (`verified → published`) are Phase 2. Conflict *resolution* (§6.6.2) is its own surface; this workspace
  only **blocks** verifying while a conflict is unresolved.

## Alternatives considered

- **One "Verify & publish" button.** Rejected: §1/§4.12 and ADR-0051 require verify and publish to be distinct
  human steps; folding them is exactly the superseded five-state mistake.
- **Gate Verify only in the disabled button.** Rejected: the rule must hold where the decision is applied, or a
  direct caller / the Phase 2 backend could verify an incomplete record. `canVerify` is enforced in
  `submitReview`.
- **Auto-resolve or ignore source conflicts.** Rejected: §6.6.2 forbids auto-resolution; an unresolved conflict
  blocks verifying until a human resolves it.
