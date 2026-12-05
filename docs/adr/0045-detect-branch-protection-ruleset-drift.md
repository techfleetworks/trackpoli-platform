# 0045. Detect branch-protection ruleset drift from CI (the fourth structural guard)

Date: 2026-12-04

## Status

Accepted

## Context

The committed `.github/rulesets/main-protection.json` is the source of truth for how `main` is
protected (27 required status checks, 0 approvals, `strict` up-to-date policy, a single
`RepositoryRole` bypass actor, deletion + non-fast-forward rules). ADR-0043 made **applying** it
reliable: `apply-ruleset.sh` runs from CI, fails closed on a non-admin identity, and its postflight
proves the live ruleset equals the committed file before the run is green. As of 2026-12-04 it has
been applied — live is at 27 checks, `enforcement: active`, verified.

But **nothing watches the live protection between applies.** The apply workflow only runs when the
committed ruleset files change (`push` to `main` on those paths) or on manual dispatch. An admin can,
through the GitHub UI or API, at any time:

- disable or remove a required status check,
- add a `bypass_actors` entry (letting someone skip protection the committed file never grants),
- lower the required-approval count or turn off the strict up-to-date policy,
- disable enforcement entirely.

None of that touches the repo, so **governance-as-code silently stops matching reality**, and the
no-human auto-deploy pipeline (ADR-0039) keeps merging and shipping against weaker protection than the
repo believes it has. This is the classic drift between declared and actual infrastructure state, and
it is exactly the failure the "structurally hard to fail" mandate's **fourth and final guard** exists
to close (guard 1: post-deploy smoke + rollback, ADR-0040; guard 2: migration shadow-apply, ADR-0041;
guard 3: Renovate auto-patching, ADR-0042; guard 4: this).

It is deliberately **last**: a drift detector is only meaningful once the committed ruleset has
actually been applied, so that `live == committed` is the true baseline it defends. Building it before
the apply (when live was 21 vs the committed 27) would have reported a permanent, expected "drift."

Open points this decision resolves:

1. What watches the live protection between applies, and how often?
2. When drift is found, does the system self-heal (re-apply) or alert a human?
3. Does this need new machinery, or can it reuse the apply's proven comparison?
4. What credential does a read of the full live ruleset need?
5. What is explicitly still NOT covered?

## Decision

Add a **scheduled, read-only drift detector** that runs the **same** hardened script in a new
`--check` (dry-run) mode and compares the live ruleset to the committed source of truth, failing the
run — loud — on any drift. No new comparison logic, no self-heal.

### A. One tool, one comparison path — a `--check` dry-run on `apply-ruleset.sh` (resolves 3)

Rather than a second script that re-implements "fetch live, compare to committed" (which would drift
from the apply's own check — the thing we are trying to prevent), `--check` is a mode on the existing
`apply-ruleset.sh`. Both the apply **postflight** and the drift **detector** call one shared function,
`verify_live_matches`, which fetches the live ruleset and runs the mutation-tested
`scripts/ruleset-diff.mjs`. The only difference is the entry point: the apply writes then verifies;
`--check` verifies and stops. This is the terraform `plan`-vs-`apply` pattern — the detector can never
disagree with what the apply guarantees, because it is the same code.

`--check` is **read-only by construction**: the check-mode branch runs the preflight and the compare,
then `exit`s before the script reaches any `gh api -X PUT`/`POST`. `test/ruleset-drift-detector.test.mjs`
asserts this structurally (the check-mode exit precedes the first write in the source), so a future
edit that let `--check` write turns the test red.

### B. Detect and alert, never self-heal (resolves 2)

On drift the detector **fails the run** and names the specific drift (`ruleset-diff` lists every
concrete difference). A failed scheduled workflow is the alert: GitHub notifies on scheduled-run
failure. A human then judges the drift:

- a **legitimate** change made in the UI first → update the committed file to match (and apply), or
- an **unwanted / unauthorized** change → re-apply the committed ruleset with `apply-ruleset.yml`.

Auto-reverting was rejected: silently re-applying would **mask an attempted protection change**, which
is precisely the security signal a human needs to see. Detect-and-alert keeps the human in the loop for
the judgment while keeping the *detection* fully automated.

### C. Scheduled daily + on demand (resolves 1)

`.github/workflows/ruleset-drift.yml` runs on `schedule` (daily, 08:17 UTC — off the hour, which
GitHub throttles) and `workflow_dispatch`. It does **not** run on PRs or on pushes that change the
ruleset files: a PR that changes the committed ruleset *intends* live to differ until applied, and the
apply workflow already reconciles+verifies those pushes. The detector's job is the **between-applies**
catch, so a daily cron (bounding drift exposure to ~a day) plus manual dispatch is the right cadence.

### D. Reuses the existing admin secret — no new credential (resolves 4)

Reading the **full** live ruleset (with `bypass_actors`) requires repository admin. The detector reuses
`RULESET_ADMIN_TOKEN` (its `Administration: write` already includes read), so no second credential is
introduced. Same **inert-until-configured** posture as `apply-ruleset.yml` and `deploy-production.yml`:
with the secret unset the job self-skips with a `::notice::` instead of failing, so merging this change
reds nothing before the credential exists. (As of this ADR the secret IS set, so the detector is live.)

### Options considered

1. **Scheduled `--check` on the existing script, detect-and-alert (chosen).** Reuses the proven
   comparison, adds no new credential, keeps a human on the judgment. One tool, one compare path.
2. **A separate drift-detector script.** Rejected: a second "fetch live + compare" implementation is a
   second thing to keep in sync with the apply — the exact duplication the four-drifts rule forbids, and
   a way for the detector and the apply to silently disagree.
3. **Auto-re-apply on drift (self-heal).** Rejected: masks an attempted out-of-band protection change,
   destroying the security signal. A GitHub ruleset also already records history; silently reverting it
   removes the human's chance to ask *who changed this and why*.
4. **GitHub ruleset "insights"/audit-log polling.** Rejected as the primary: the audit log shows that a
   change happened, not whether current live state still equals the committed file. Comparing the actual
   live ruleset to source is the invariant we care about; the audit log is a complement, not a substitute.
5. **Run `--check` as a required PR status check.** Rejected: a PR that legitimately changes the committed
   ruleset would be blocked by its own not-yet-applied change, and PRs do not need admin credentials. Drift
   is a property of `main` + live, so a scheduled check on `main` is the right scope.
6. **Status quo — no drift detection.** Rejected: that is the gap in the Context; applied protection can
   silently weaken with no signal.

## Consequences

- **Out-of-band protection weakening is caught within a day, with the specific drift named.**
  `[inferred]` from the workflow cadence + `ruleset-diff` semantics; strengthens to `[observed]` the
  first time a real drift (or an intentional out-of-band change) is caught by a scheduled run — **not
  yet exercised** against a live drift.
- **The detector cannot disagree with the apply.** `[proven]` — both call the single
  `verify_live_matches`, which uses `ruleset-diff.mjs`, whose detection is mutation-tested by
  `test/ruleset-diff.test.mjs` (14 cases). `test/ruleset-drift-detector.test.mjs` proves the one-path
  contract and the read-only guarantee.
- **The detector never writes.** `[proven]` — `test/ruleset-drift-detector.test.mjs` asserts the
  check-mode branch exits before any `PUT`/`POST` in the script source; `bash -n` confirms the script
  parses.
- **No new credential, no new inert-until-configured risk.** `[observed]` — reuses
  `RULESET_ADMIN_TOKEN`; the job self-skips when it is absent (same guarded shape as the apply, proven by
  reading the workflow).
- **Reversible.** Deleting `ruleset-drift.yml` (and the `--check` branch) restores the prior state with
  no other change; the apply path is untouched by the dry-run mode. `[observed]`.
- **Completes the four guards.** With guard 4 in place, the pipeline has: a deploy that smoke-tests and
  rolls back (1), migrations that fail on a clone before prod (2), dependencies that self-patch (3), and
  branch protection that cannot silently weaken (4).

## Residual / not covered

- **Judgment on a real drift is still a human's.** The detector finds and names drift; it does not
  decide whether a change was legitimate. `[documented]`.
- **Detection latency is up to the cron interval (~1 day).** A drift introduced and reverted within the
  window is not caught by the scheduled run (manual dispatch or the audit log would catch it).
  `[documented]`.
- **End-to-end "catches a live drift" is not yet observed.** The detection logic is proven in unit tests
  and the read-only/one-path contract is proven, but the whole workflow catching an actual out-of-band
  change has not been exercised on the live repo. `[not-assessed]`.
- **Only the `main-protection` ruleset is watched by default.** Other rulesets (e.g. `e2e-acceptance`)
  would each need their own dispatch input / schedule entry. `[documented]`.

## Evidence ledger

| Claim | State | Re-runnable source | Limitation |
|---|---|---|---|
| The drift comparison detects every weakening it asserts | `proven` | `node --test test/ruleset-diff.test.mjs` (14 mutations: missing/extra check, weakened approvals, enforcement off, extra bypass actor, dropped rule type, non-object payload) | Covers the invariants `diffRuleset` compares, not every conceivable ruleset field |
| `--check` is read-only (never writes) | `proven` | `test/ruleset-drift-detector.test.mjs` — the check-mode exit precedes the first `PUT`/`POST` in the script source | A source-contract assertion; a shell detector cannot be fully unit-run without a live admin `gh` |
| Detector and apply share ONE comparison path | `proven` | `test/ruleset-drift-detector.test.mjs` — `verify_live_matches` defined once, called by both paths | Structural; proves shared code, not identical runtime behaviour on every input |
| The script parses and the check mode is wired | `proven` | `bash -n scripts/apply-ruleset.sh`; `node --test test/ruleset-drift-detector.test.mjs` | Static checks; does not exercise a live `gh` round-trip |
| The workflow is inert until the admin secret is set | `observed` | reading `.github/workflows/ruleset-drift.yml` (the `-z "$GH_TOKEN"` self-skip) | The secret is currently set, so the live run is active, not skipped |
| A real out-of-band drift is caught and alerts | `not-assessed` | Would need a deliberate live drift + a scheduled run | Not exercised against live drift yet |
