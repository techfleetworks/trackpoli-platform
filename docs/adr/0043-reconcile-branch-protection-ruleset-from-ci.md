# 0043. Reconcile the branch-protection ruleset from CI (stop the silent local no-op)

Date: 2026-12-03

## Status

Accepted

## Context

`scripts/apply-ruleset.sh` applies a committed ruleset (`​.github/rulesets/main-protection.json`) to the
live repo so branch protection is governance-as-code (ADR-0033). `deploy-production.yml` names it as the
step that makes "the full committed status-check set" the automated gate "that stands between a merge and
production" (ADR-0039). The live ruleset currently enforces **21** required checks; the committed file
declares **27** (it adds the six `check (*)` jobs — bundle-size, dependencies, lint, secrets, typecheck,
unit). Closing that gap is also the prerequisite for guard 4 (the ruleset drift-detector): a drift-detector
cannot run while committed and live already disagree.

The problem this decision fixes is not the ruleset content — it is that **applying it kept failing
silently**, repeatedly, across a whole working session:

1. The script was run by a read-only `gh` identity (`mdennersw`, `admin:false`). The ruleset `PUT` was
   refused with a 403, `set -euo pipefail` aborted, and a `> apply-output.txt 2>&1` redirect hid the error.
   The live ruleset stayed stale with **no signal** — the run "finished without printing anything".
2. Every attempted fix was a different facet of the same fragility: which `gh` account is *active* (it keeps
   reverting to the read-only one), whether `gh` is on `PATH`, which shell interpreted the command (cmd vs
   PowerShell vs Git Bash vs WSL), and whether output was redirected away. A correct run depended on an
   admin-authenticated session being active at the exact moment of apply, and that kept not being true.

The root cause is structural: **a mandatory admin step was being run by hand from a flaky local terminal,
with no check that it had the rights to do it and no verification that it worked.** `release-deployment-safety`
is explicit — a release process must be "observable while it rolls out" and must not "let a deploy become an
outage or a lockout". A silent no-op on branch protection is exactly that failure.

Open points this decision resolves:

1. How does applying the ruleset stop depending on which account is active in a human's local shell?
2. How does a run become impossible to pass while the live protection did not actually change?
3. What credential does CI use, given the Actions `GITHUB_TOKEN` cannot manage rulesets?
4. How does this interact with guard 4 (the drift-detector) and the one-at-a-time guard ordering?

## Decision

Move ruleset application **into CI** and make the script **fail closed and self-verify**, so neither a human
terminal nor an unprivileged identity can produce a silent no-op.

### A. Reconcile from CI, authenticated by an admin secret (resolves 1, 3)

`​.github/workflows/apply-ruleset.yml` runs the **same** `scripts/apply-ruleset.sh` on a clean Ubuntu runner,
on `workflow_dispatch` and on a push to `main` that touches `​.github/rulesets/**` (or the apply scripts). It
authenticates with `GH_TOKEN: ${{ secrets.RULESET_ADMIN_TOKEN }}`. gh takes its identity from `GH_TOKEN`, so
**the admin secret *is* the authenticated user** — there is no keyring and no ambient "active account" to get
wrong, which is the entire class of failure above. The Actions `GITHUB_TOKEN` is **not** used: GitHub's REST
docs require **Administration: write** to manage repository rulesets, and that is not a permission the
`GITHUB_TOKEN` can be granted — only a fine-grained PAT or a GitHub App installation token carries it.

**Inert until configured:** until `RULESET_ADMIN_TOKEN` is set, the job self-skips with a `::notice::`
instead of failing — the same posture as `deploy-production.yml` (ADR-0015), so merging this change reds
nothing before the credential exists.

### B. The script fails closed and proves the result (resolves 2)

Three guards in `scripts/apply-ruleset.sh` make a silent no-op impossible:

- **Preflight.** Refuse to start unless `gh` and `node` are present, gh is authenticated, **and the
  authenticated identity has `admin` on the repo** (`gh api repos/$REPO --jq '.permissions.admin'`). A
  non-admin run stops **loud**, naming who is authenticated and how to switch, instead of a hidden 403. (Run
  as `mdennersw` this now exits 1 with that message and writes nothing — the live count stays 21.)
- **ERR trap.** Any failed step prints the authenticated login + admin flag and states the ruleset was **not**
  applied, so a failure is always explained, never blank.
- **Postflight.** After the write, re-fetch the **live** ruleset and assert it equals the committed file via
  `scripts/ruleset-diff.mjs`. A 2xx from the write is not trusted on its own; the run is green only when the
  live protection **provably matches** the source of truth, and a mismatch fails loud.

`scripts/ruleset-diff.mjs` is pure (a `diffRuleset(committed, live)` that lists every concrete drift) behind a
thin `--compare` CLI — logic in a module, thin wrapper (decisions.md) — and its detection is proven by
`test/ruleset-diff.test.mjs` in the `test` gate (verifiable-quality-gates): a missing check, an extra check,
fewer approvals, enforcement off, a dropped rule type, and a non-object payload each flip it to FAIL, so the
postflight cannot vacuously pass.

### Options considered

1. **CI reconcile with an admin secret + a hardened, self-verifying script (chosen).** Removes the human
   terminal from the path entirely and makes "applied" mean "verified against source". Costs one admin action:
   create a token and store it as a secret.
2. **Harden the local script only (no CI).** Rejected as the whole answer: it makes a *local* run fail loud
   instead of silent (a real improvement, kept as part A's script), but it still depends on the operator
   having an admin-authenticated session locally — the exact thing that kept not being true. The hardening is
   necessary but not sufficient; CI is what makes it structural.
3. **Use the Actions `GITHUB_TOKEN` in CI (no secret).** Rejected: it cannot be granted Administration:write,
   so it cannot manage rulesets. Verified against GitHub's REST "rules" and fine-grained-PAT permission docs.
4. **A GitHub App installation token instead of a PAT.** Viable and arguably better long-term (no personal
   token to rotate), but heavier to set up for a single repo. The workflow is token-source-agnostic
   (`GH_TOKEN`), so switching to an App later needs only a new secret, no code change — recorded as the
   fallback, not chosen now.
5. **Status quo — apply by hand locally.** Rejected: that *is* the recurring silent-failure in the Context.

## Consequences

- **Applying the ruleset no longer depends on a local shell or an active account.** `[inferred]` from the
  workflow + `GH_TOKEN` identity model; reaches `[observed]` on the first dispatched run once
  `RULESET_ADMIN_TOKEN` is set — **not yet exercised** (secret not created; enabler in `docs/TODO.md`).
- **A silent no-op is structurally impossible.** `[observed]` for the fail-closed half: run by the read-only
  account the script exits 1 at preflight with a named reason and the live count stays 21.
  `[proven]` for the verification half: `node --test test/ruleset-diff.test.mjs` shows a missing/extra check,
  wrong approvals, enforcement off, a dropped rule type, and a non-object payload all fail the comparison.
- **This is the enabler for guard 4, not guard 4.** Reconcile *corrects* drift (applies committed → live);
  the drift-detector *detects* it. Once this workflow has applied the committed ruleset (live reaches 27),
  committed and live agree and guard 4 can be added as the last guard without flagging a pre-existing gap.
  `[documented]`
- **Ordering.** PR #87 (guard 3) is merged, so the shared append-only logs are settled; this change branches
  cleanly off `main`. It touches no guard's logic — it is release tooling that unblocks the admin step.
- **Residual — the secret must be created.** The workflow is **inert until `RULESET_ADMIN_TOKEN` is set** by
  an admin. Until then protection is still only the live 21 checks, and the committed-vs-live gap persists.
  `[documented]`; tracked in `docs/TODO.md`.
- **Residual — the token is a standing credential.** A fine-grained PAT with Administration:write is powerful
  and must be scoped to this repo and rotated; a GitHub App token (option 4) is the lower-standing-risk
  successor. `[documented]`
- **Reversible.** Deleting the workflow restores the manual path; the hardened script is strictly safer than
  the old one in either case. `[observed]` — the job self-skips when the secret is absent.

## Evidence ledger

| Claim | State | Re-runnable source | Limitation |
|---|---|---|---|
| The postflight comparison detects a live ruleset that does not match committed | `proven` | `node --test test/ruleset-diff.test.mjs` (missing check, extra check, wrong approvals, enforcement off, dropped rule type, non-object payload all FAIL; the real committed file self-matches) | Compares the fields it asserts (checks, approvals, enforcement, rule types), not every ruleset parameter |
| A non-admin run fails closed and writes nothing | `observed` | ran `bash scripts/apply-ruleset.sh` as `mdennersw` → exit 1, "lacks admin" message, live count still 21 | Observed for the read-only account; the admin happy-path is exercised only on a real apply |
| The Actions `GITHUB_TOKEN` cannot manage rulesets | `documented` | GitHub REST "rules" + fine-grained-PAT/GitHub-App permission docs (Administration: write required) | Doc-based; `GITHUB_TOKEN` is not listed as grantable Administration:write |
| CI reconcile applies the committed ruleset (live reaches 27) | `not-assessed` | Would need `RULESET_ADMIN_TOKEN` set and the workflow dispatched | Secret not created; workflow inert until an admin enables it |
| The script is syntactically valid and self-skips safely when unconfigured | `observed` | `bash -n scripts/apply-ruleset.sh`; the workflow's `if [ -z "$GH_TOKEN" ]` notice-and-exit-0 branch | Not yet run end-to-end on a live runner |
