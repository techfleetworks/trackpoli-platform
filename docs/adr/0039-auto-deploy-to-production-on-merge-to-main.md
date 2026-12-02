# 0039. Any developer, any computer: auto-deploy on merge + a 0-approval solo-merge gate

Date: 2026-12-02

## Status

Accepted

## Context

The team wants **any developer, from any computer**, to push code, merge it, and have the change
deployed to **Vercel production** and migrated into **Supabase** — with no per-developer setup, no
local credentials, and no human approval in the path. Auditing the current state (evidence state in
brackets; every source re-runnable) found three of the four pieces already in place and one missing,
plus two drifts between the committed governance-as-code and what is actually live:

- **"Any computer" is already satisfied.** `[observed]` `deploy-production.yml` runs the migration, the
  Edge Function deploy and the Vercel deploy **in CI from repo-held secrets**
  (`SUPABASE_ACCESS_TOKEN`, `PRODUCTION_SUPABASE_DB_PASSWORD`, `VERCEL_*`, variable
  `PRODUCTION_SUPABASE_PROJECT_REF`). A developer never needs those values locally.
- **The deploy was manual.** `[observed]` The trigger was `workflow_dispatch` only, so a merge shipped
  nothing. This is the missing piece.
- **Drift A — approvals.** `[proven]` The live `main-protection` ruleset required **0** approving
  reviews (`gh api repos/<repo>/rulesets/25118403`), but the committed source-of-truth
  `.github/rulesets/main-protection.json` specified **1**. Running `scripts/apply-ruleset.sh` (an open
  TODO) would have re-imposed 1 — and GitHub forbids self-approval, so at 1 a developer needs a second
  person, breaking "merge your own change." The two sources disagreed.
- **Drift B — required checks.** `[observed]` (`Compare-Object` of the live ruleset vs the committed
  file) The live ruleset was **missing six** required status checks that the committed file lists:
  `check (lint)`, `check (typecheck)`, `check (unit)`, `check (bundle-size)`, `check (dependencies)`,
  `check (secrets)`. So at live 0-approval, a merge was gated by the skill/arch/routing/receipt/
  design-system checks but **not** by unit tests, typecheck, or secret-scanning.

Open points this decision resolves:

1. How does a merge reach production without each developer wiring a local toolchain?
2. Is auto-migrating production on every merge acceptable with no human approval?
3. What makes a **0-approval** merge gate safe, given Drift B left real automated checks un-enforced?
4. What stops an unconfigured repo from reddening `main` on every merge?
5. What is the residual risk, and what is explicitly NOT covered here?

The standing environment decision still holds: **production only, no staging** (ADR-0015);
`deploy-staging.yml` stays inert.

## Decision

Two coupled parts, shipped together because "any developer can merge AND it deploys" needs both.

### A. Auto-deploy to production on merge to `main` (resolves 1, 2, 4)

Add `on.push.branches: [main]` to `deploy-production.yml`. The `deploy` job runs on
`github.event_name == 'push'` **or** a manual `deploy` dispatch; the `rollback` job runs **only** on a
`workflow_dispatch` with `action == 'rollback'` (a merge never rolls back). The pipeline is otherwise
unchanged: same expand-then-contract ordering, same `concurrency` group serializing deploys so two
quick merges queue rather than race the migration.

- **No human gate on the deploy (2).** What makes an unreviewed auto-migration acceptable is that the
  **migration-safety gate runs before merge, not at deploy**: the `schema-change-needs-adr-and-safety`
  routing rule requires `check:migrations` on any `supabase/migrations/**` change, so a
  destructive/lock-taking migration cannot merge. Deploy-time only applies migrations already
  **linter-checked** at merge-time (see KNOWN GAP 2 — the linter is not a full parser).
- **Inert until configured (4).** The `deploy` job self-skips with
  `if: ${{ vars.PRODUCTION_SUPABASE_PROJECT_REF != '' && (github.event_name == 'push' || inputs.action == 'deploy') }}`.
  Unset variable → job skipped (neutral), so an un-provisioned repo does not fail
  `supabase db push --project-ref ""` on every merge (ADR-0015 posture). `vars` is readable in a
  job-level `if`; `secrets` is not — so the guard keys on the variable.

### B. A 0-approval solo-merge gate, with the full automated check set enforced live (resolves 3)

Reconcile the committed ruleset to the team's intent and close Drift A **and** Drift B:

- **Set `required_approving_review_count: 0`** in `.github/rulesets/main-protection.json` (was 1), so
  any developer self-merges with no peer approval. This matches the live state and removes the latent
  flip-to-1 that `apply-ruleset.sh` would otherwise cause.
- **Enforce the full committed check set live.** Because a 0-approval merge has no human reviewer, the
  automated gate must actually be the gate. `apply-ruleset.sh` is to be run (by a repo admin) so the
  live ruleset gains the six missing checks. All six are real matrix/jobs in `check.yml` triggered on
  `pull_request` (`[observed]`), so requiring them does not deadlock merges.
- **The trade-off (threat model, owasp-secure-coding-bdd lens).** Dropping human approval to 0 widens
  who can land code on `main` with no second pair of eyes. Mitigations that remain: the full automated
  gate (lint, typecheck, unit, bundle-size, dependency-audit, gitleaks secret-scan, the 16 skill gates,
  routing, receipt, arch-review, design-system), `strict_required_status_checks_policy: true` (branch
  must be current), no force-push / no branch deletion, `bypass_actors` limited to the admin
  RepositoryRole, and the full audit trail of who merged what. The accepted residual: a developer can
  merge a change that is automation-clean but semantically wrong with no human catching it. The team
  chose this for merge velocity; the escape hatch is one line (`required_approving_review_count: 1`
  back + re-apply).

### Options considered

1. **Keep manual `workflow_dispatch` only.** Rejected: meets "any computer" but not "merge → deploys."
2. **Auto-deploy on merge, 0-approval merge, full checks enforced (chosen).** Matches the request; the
   automated gate carries the safety that the absent human reviewer would have.
3. **Auto-deploy, but 1 required peer approval.** Rejected by the team (reintroduces a human gate they
   asked to remove), but kept as the documented escape hatch.
4. **0 approvals but leave Drift B (6 checks still un-enforced live).** Rejected: 0 human review **and**
   no unit/typecheck/secret-scan gate is too weak; a skeptical audit surfaced this and the team chose
   to enforce the full set instead.
5. **Let Vercel's own Git integration auto-deploy.** Rejected as the sole path: Vercel's Git deploy
   ships the app but does **not** run the Supabase migration or the Edge Function deploy, so the schema
   half would be missed, and running both would double-deploy. The Actions workflow is the single
   deploy path — see KNOWN GAP 3.

## Consequences

- **A merge to `main` ships to production, solo.** Once the secrets + `PRODUCTION_SUPABASE_PROJECT_REF`
  are set and `apply-ruleset.sh` has run, any developer's merge migrates Supabase and deploys Vercel
  production automatically, from CI, with no local credentials and no approver. `[inferred]` from the
  Actions trigger + GitHub expression semantics + the identical staging pattern; reaches `[observed]`
  only when a real merge runs the job green — **not yet exercised**, and the secrets could not be
  verified from the repo (listing Actions secrets returns HTTP 403 to a non-admin token).
- **Reversibility is manual and coarse.** Rollback is the existing `workflow_dispatch` `rollback`
  action (`vercel rollback`). Expand-only migrations keep a Vercel rollback safe. `[observed]` the path
  exists; `[inferred]` it completes within minutes (not drilled).
- **KNOWN GAP 1 — no post-deploy smoke test** (`release-deployment-safety` Step 6). With auto-deploy, a
  merge that builds green but is broken at runtime ships to production with only the manual rollback.
  Tracked in `docs/TODO.md`; recommended next hardening.
- **KNOWN GAP 2 — the migration gate is a linter, not a parser.** `check-migration-safety.mjs`
  self-documents as a regex/statement linter: it does **not** catch unsafe data backfills
  (one-shot `UPDATE`s), long-running non-DDL, or every dialect quirk. With approval-free auto-apply to
  production, that residual matters; it pairs with the missing smoke test. `[observed]` from the
  script header.
- **KNOWN GAP 3 — Vercel double-deploy is unverified.** This change assumes Vercel's own Git
  production auto-deploy is **off** so the Actions workflow is the single deploy path. That state could
  not be checked from the repo (`[not-assessed]`); if Vercel is auto-deploying on push, the new trigger
  would double-deploy or race. Confirm-and-disable is tracked in `docs/TODO.md`.
- **Merge authority is now broad but automation-gated.** Anyone who can push can land code on `main`
  with no human review; the full `check.yml` + skill/arch gates are the only thing between a merge and
  production. This is the deliberate trade in part B.
- **Still "production only."** `deploy-staging.yml` is untouched and inert (ADR-0015).
- **Reversible.** Removing the `push:` trigger restores manual-only deploy; setting
  `required_approving_review_count` back to 1 (and re-applying) restores peer review.
