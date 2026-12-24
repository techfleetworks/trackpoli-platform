# 0064. Bulk operations are a plan→commit seam with per-record eligibility, partial-failure handling, and a change-party timeline coupling (§4.13)

Date: 2026-12-15

## Status

Accepted. Applies the write-seam pattern (ADR-0054–0063) to bulk operations (§4.13, acceptance 6.5), reusing
the shared URL-safety owner (ADR-0060) for the party-change source. It records a decision on part of a §8 open
governance question — **which records are bulk-editable** per action.

## Context

§4.13 asks for list bulk actions — **Send to review / Change party / Delete** — over selected records, with
**partial-failure handling**, and (6.5) a confirmed bulk change must update **only intended records/fields**.
Change-party (P30–P33) additionally must create a dated, sourced `party_change` **timeline event**
(`worth_checking=true`) so the party field and the public timeline never drift (§6a).

Forces:

- **A bulk job is not all-or-nothing.** Some selected records are eligible, some are not; of the eligible ones,
  a real run can succeed for some and fail for others. The model must express per-record outcomes and let the
  **failed** subset be retried — not re-run the whole batch (which would re-apply the successes).
- **Only intended records/fields.** An ineligible record (a published record you tried to delete, a record
  already in the target party) must be **skipped with a reason**, never silently changed. A change-party must
  touch only the party field (+ its coupled timeline event), nothing else.
- **Change-party is sourced, dated, and coupled (§6a).** A party change with no source, an unsafe source, or no
  date cannot run; and it must carry the `party_change` timeline event, or the timeline and the party drift.
- **The write path is Phase 2.** Persistence (the status changes, the party field + timeline events, the
  soft-deletes, each audited, plus the per-item success/failure of the run) is deferred. A bulk "commit" that
  silently did nothing would be a lie (skeptical-audit).

## Decision

1. **A pure `bulkOperations.ts` service owns the governance; the UI depends down onto it.**
   - `planBulkOperation(records, action, params?)` judges every selected record independently and returns
     per-record **eligibility** (eligible, or skipped with a reason). It touches only the records passed in. A
     change-party with no target party, an invalid http(s) source (via the shared `isHttpUrl`, ADR-0060), or no
     effective date is a **`fatalError`** (the whole op cannot run). An empty selection is a `fatalError`.
   - **Eligibility rules (the §8 governance decision, for the team to confirm):** *send to review* — only a
     `draft` or `needs_correction` record (others skipped with why); *change party* — only a record not already
     in the target party; *delete* — only a **non-published** record (a published record must be unpublished
     first, so bulk delete cannot yank live public data).
   - `partyChangeTimelineEvent(params)` builds the coupled, dated, sourced `party_change` event
     (`worthChecking: true`); `commitBulkOperation` returns it on a change-party, so the §6a coupling is
     explicit, not forgotten.
   - `commitBulkOperation(plan)` is the async seam. It returns `write-path-pending` with eligible records as
     `pending` and ineligible ones as `skipped` (reason kept), **saving nothing**; a `fatalError` becomes
     `error`, an all-skipped plan becomes `nothing-eligible`. The change-party params are read from the **plan**
     (where `planBulkOperation` stored the validated copy), not a second argument — so the §6a coupling is
     **guaranteed by the seam**: a change-party commit cannot run without its sourced, dated `party_change`
     event, and a plan that somehow lost its params is refused with `error` rather than silently uncoupled.
   - **Partial-failure handling (6.5):** the shape a Phase-2 run returns — `BulkRunItem` with
     `succeeded | failed | skipped` — plus `summarizeRun`, `retryableItems` (the **failed** subset only; a
     skipped record was ineligible by rule, not a transient failure), and `runFullySucceeded`. These are pure
     and tested now, so the Phase-2 backend reuses them.

2. **The bulk bar (Figma P2 selection + P30–P33) is honest.** It appears when rows are selected, previews the
   plan (how many will change, how many are skipped and why) before any action, carries the change-party
   form (party + source + date, with the timeline coupling explained), and reports that nothing is saved yet —
   it never claims records were changed. Selection operates over the currently **filtered** rows only.

## Consequences

- **Good:** per-record eligibility + the partial-failure/retry model live in one pure place the Phase-2 backend
  reuses; a bulk change is previewed before it runs (no surprise mass edit); the change-party timeline coupling
  is built into the commit result; the source reuses the one URL-safety owner.
- **Cost / trade-off:** today's commit cannot produce real `failed` outcomes (nothing is written), so the
  partial-failure helpers are exercised by tests with Phase-2-shaped fixtures, not a live run. That is honest;
  real failures arrive with the write path.
- **Deferred:** the status changes, the party field + the `party_change` timeline-event writes, the
  soft-deletes, the audit-log entries, and the per-item run results are Phase 2. The table's selection column is
  an **optional** prop, so the read-only list path is unchanged.

## Alternatives considered

- **All-or-nothing bulk (fail the whole batch on any error).** Rejected: 6.5 requires partial-failure handling;
  re-running a whole batch would re-apply the records that already succeeded.
- **Change party without the coupled timeline event.** Rejected: §6a — the party field and the public timeline
  would drift. The commit result carries the `party_change` event.
- **Re-implement the URL check for the party-change source.** Rejected: ADR-0060 — reuse the single
  `@/lib/urlSafety` owner.
- **Let bulk delete remove published records.** Rejected: it would yank live public data; a published record
  must be unpublished first (skipped with a reason).
