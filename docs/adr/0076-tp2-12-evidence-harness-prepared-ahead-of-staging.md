# 0076. Prepare the TP2-12 evidence harness ahead of staging (gated k6 + Playwright)

## Status

Accepted — 2026-12-21. Scopes what of TP2-12 ("fast, accessible, observed and hardened") can be built
now, before the record framework and a staging environment exist. Numbered 0076 to sit after the
Phase-3/safe-fetch/AG-Grid ADRs (0052–0075) on their unmerged branches; `main` holds through 0051.

## Context and Problem Statement

TP2-12 is the closing wave: it *proves* Phase 2 against its NFRs (E2E2-01…08 pass, axe + manual a11y,
k6 load meets NFR2-P1…P3, jobs observed) rather than building new features. All of that needs the record
framework (TP2-01…11) and a staging/seeded backend — neither of which exists in the repo today (the
Record-Framework SQL is absent; see the Phase 2 remediation plan, gate 3). So TP2-12 cannot be *run*.

But two things are decidable and buildable now and are pure cost later if deferred: the **shape** of the
load test (which operations, which budgets) and the **mapping** of E2E2-01…08 to executable specs. The
question is whether to author that harness now, gated and skipped, or wait until the backend lands.

## Decision Drivers

- **Prove NFRs before go-live, not after** (`release-deployment-safety`, `sre-operational-readiness`): the
  budgets are known now (the ticket acceptance rows); encode them while they are fresh.
- **The repo already gates full-stack specs** behind `E2E_FULL_STACK` — a proven pattern to reuse, so a
  credential-free CI run stays green.
- **Free / open-source tooling** (project preference): k6 is OSS, scripts are plain JS, no license.
- **No fabrication** (`skeptical-audit`): author only what is documented (budgets, scenario shapes), with
  TODO markers where the real route/selector is unknown — never invented.

## Considered Options

- **Option A — author the harness now, gated + skipped.** k6 load script with the per-operation p95
  budgets as thresholds; Playwright E2E2-01…08 as `test.fixme` scaffolds behind `E2E_FULL_STACK`; the
  sign-off prep (Q-2-09 Legal question, Q-2-03 deferral). Ready to run the moment the backend + staging
  land; nothing runs in CI meanwhile.
- **Option B — defer the whole of TP2-12 until the backend exists.** Less code now, but the budgets and
  the E2E2 mapping get re-derived under go-live pressure, and the gated-harness pattern is not set up.
- **Option C — author runnable specs now with placeholder selectors/routes.** Rejected: the UI/routes do
  not exist, so this would fabricate selectors that diverge from the real screens — false confidence.

## Decision Outcome

**Chosen: Option A.** Ship, all inert in CI:

1. `k6/records-load.js` (+ `k6/README.md`) — a constant-VUs load script with one k6 threshold per
   operation encoding the NFR2 budgets: list/detail/save/submit/verify/unpublish **p95 ≤ 1s**, publish
   **p95 ≤ 2s**, error rate < 1%. Parameterized by `BASE_URL`/`ADMIN_TOKEN`; routes are the documented
   admin shape with TODOs to confirm against the real handlers. Not wired into CI.
2. `e2e/records-phase2.full-stack.spec.ts` — E2E2-01…08 as `test.fixme` scaffolds behind
   `E2E_FULL_STACK`, each carrying the agreed scenario shape and its latency budget as a comment outline.
   No fabricated selectors.
3. The sign-off prep lives with the Phase 2 planning docs (on `docs/phase-2-source-of-truth`): the Q-2-09
   Legal question (prepared for Lucy to raise) and the Q-2-03 dated deferral.

`k6/` is added to the architecture-gate `ignore` list (it is external load-test tooling, like `e2e`/
`tests`).

**Why not B/C:** B re-does known work under pressure and leaves the gating unset; C fabricates against a
UI that does not exist, the one thing `skeptical-audit` forbids.

## Patterns applied (`pattern-selector`)

- **Executable specification, deferred (gated test double).** Force: prove NFRs that cannot run yet.
  Pattern: author the assertions now, gate them off until their dependencies exist. Prevents: re-deriving
  budgets and scenario mappings later. Verified: the specs compile and are collected-but-skipped; the k6
  script parses.

## Consequences

- **Good:** the moment TP2-01…11 + staging land, TP2-12 is "fill in the bodies and run," not "design the
  proof." The budgets are captured verbatim from the acceptance rows; the E2E2 mapping is fixed.
- **Cost / limits:** the specs are **not runnable** and the k6 routes/bodies are placeholders until the
  backend exists — they assert nothing in CI today, and must not be mistaken for passing coverage. The
  measured p95s still have to be walked into `docs/nfr-results.md` when a real run happens. The per-op
  budgets trace to the TP2-02/03/07/08 acceptance rows; if the canonical NFR2 table differs, the table
  wins and the thresholds are updated.
