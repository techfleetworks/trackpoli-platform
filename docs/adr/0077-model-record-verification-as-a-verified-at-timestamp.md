# 0077. Model record verification as a `verified_at` timestamp, not a boolean

## Status

Accepted — 2026-12-23 (agreed by the TrackPoli team). Settles the F1 question raised by the
architecture review of PR #112 (the admin Politicians list): whether the record's `verified` field is a
real axis or a duplicate of `status`. The team confirmed it is a real, independent axis and chose to
model it as a timestamp. The **decision** is final now; the **implementation** lands with the
record-framework migrations (013–017), which are not yet in the repo — so this ADR fixes the data-model
rule ahead of the schema, the same way ADR-0075 fixed the grid-library rule ahead of the grid component.
Numbered 0077 — `main` holds through 0076.

## Context and Problem Statement

The politician record carries two fields that, in the current fixtures, say the same thing:

- **`status`** (`src/services/politicians/politicianTypes.ts`) — the workflow position, six states:
  `draft → awaiting_review → verified → published`, plus `needs_correction` and `rejected`. Drives the
  status chip and the list filter.
- **`verified: boolean`** — documented as "whether the record's facts carry a completed verification
  (distinct from being published)." Intended as a separate axis: have the facts been checked, independent
  of workflow position.

In all 8 fixtures the two are perfectly correlated — `verified` is `true` exactly when `status` is
`verified` or `published` — so today `verified` is fully derivable from `status`. Storing a value you can
compute from another is two copies of one fact: once this is a real Supabase column, every verify/publish
step must write both in lockstep, and the first missed write makes them disagree. Yet one consumer,
`politicianOverview.ts`, already reads the two as independent (`if (!record.verified && status !==
'rejected')`), which only makes sense if a non-rejected, even `published`, record can be unverified. The
code claims independence; the fixtures never demonstrate it. The question the team had to settle: **can a
record's verification state legitimately differ from its workflow status** — concretely, can a
`published` record ever be unverified (its sources went stale, but it is still live)?

## Decision Drivers

- **Single source of truth** (`enterprise-architecture-standards`, decisions.md "one owner per fact"): do
  not store a second copy of a fact another column already determines.
- **Model the real axis, if there is one**: if verification genuinely diverges from workflow, it must be
  owned explicitly, with a defined meaning and a divergence rule — not asserted in a comment.
- **Auditability and recoverability** (`compliance-data-lifecycle`): a verification fact the records table
  carries should say *when* it happened, so it can be audited, expired, and reconstructed after a bad
  write — a bare boolean can do none of these.
- **Safe migration** (`release-deployment-safety`): whatever is chosen must land expand-and-contract, with
  no single deploy that both adds the new shape and drops the old.

## Considered Options

- **Option 1 — Derive it.** Drop the field; compute `verified` from `status` in one helper. Simplest, and
  correct only if the two can never legitimately diverge. Rejected: the team confirmed they can.
- **Option 2 — Keep the boolean, prove it with a divergent fixture.** Keeps the duplication the review
  flagged — a separate stored boolean every verify/publish path must write correctly, forever, with no
  provenance and no recovery path. Rejected: highest ongoing maintenance cost, lowest auditability.
- **Option 3 — Model it as `verified_at timestamptz NULL`.** A real second axis that is self-justifying:
  it carries information `status` does not (the *time* verification happened), so it is not a duplicate of
  anything. Verification can be expired (`verified_at < now() - interval`), audited, and recovered.
  `verified` becomes a derived read. Chosen.

## Decision Outcome

Chosen: **Option 3** — the records schema stores `verified_at timestamptz NULL` (NULL = never verified).
`status` remains the one owner of workflow position; `verified_at` is the one owner of "when were the
facts last confirmed." The boolean `verified` is replaced by a derived read through a single helper
`isVerified(record)` (optionally with a freshness window), so verification and publication stay separate
steps — the same "verify ≠ publish" principle already encoded in the TP2-12 reviewer workspace.

Implementation, carried out with the record-framework migrations (not as a patch to the current fixtures
stack):

1. **Schema:** add `verified_at timestamptz NULL` to the records table; index it if the
   "needs re-verification" filter is wanted.
2. **Migration (expand-and-contract):** add the nullable column; backfill
   (`verified_at := updated_at` where `status ∈ {verified, published}`, else `NULL` — approximate, since
   old rows do not record the real verification time); only then cut consumers over and remove the boolean.
3. **Type:** `readonly verified: boolean` → `readonly verifiedAt?: string`, plus the `isVerified()` helper.
4. **Consumers:** `PoliticianDetail.tsx` (the label) and `politicianOverview.ts` (the `unverified` flag)
   read the helper — `politicianOverview.ts`'s independence assumption is now correct by construction.
5. **Fixtures:** set `verifiedAt` timestamps and add at least one divergent row (`published` + stale/null).

## Consequences

- **Positive:** no mirrored boolean to keep in lockstep, so the drift class the review flagged is gone;
  verification gains provenance (the *when*), expiry, and audit/recovery; `status` and `verified_at` each
  have exactly one owner.
- **Negative / cost:** more schema work up front than a boolean — a real migration with an approximate
  backfill (existing rows know only *that* they were verified, not when), and a slightly richer query/index
  for the re-verification filter.
- **Residual / follow-up:** the freshness window (if verification should expire) is a separate policy call,
  deferred to the record-framework work; until it is set, `isVerified()` means simply `verified_at IS NOT
  NULL`. This ADR builds on ADR-0051 / closed decision Q-2-05 (the record lifecycle) and is superseded only
  if the lifecycle model itself changes. The DB-maintenance trade-off analysis behind choosing Option 3
  over Options 1 and 2 was recorded in the team's F1 decision brief.
