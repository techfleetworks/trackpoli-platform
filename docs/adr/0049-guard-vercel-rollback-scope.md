# 0049. Make a scopeless `vercel rollback` impossible to merge (structural guard 6)

Date: 2026-12-05

## Status

Superseded by [ADR-0050](0050-rollback-resolves-team-via-project-link.md).

The fix and guard in this ADR were **falsified by the live production run** (run 47603167371): with
`--scope "$VERCEL_ORG_ID"` present AND a `.vercel` project link already written by the deploy step in the same
job, the auto-rollback still exited `User not found (404)`, while the same token had just run `vercel deploy`
(no `--scope`) successfully. A team-id `--scope` is the *cause* of the 404, not the fix. ADR-0050 inverts the
decision: a rollback resolves its team from the pulled project link, with no `--scope`. The guard and its gate
name changed accordingly (`check:vercel-scope` → `check:vercel-rollback`).

## Context

The production deploy's recovery path is `vercel rollback`. It runs in two places in
`deploy-production.yml`: the **auto-rollback** step re-promotes the last known-good deployment when the
post-deploy smoke test fails (guard 1, ADR-0040), and the manual `rollback` `workflow_dispatch` job is the
human break-glass. Both were invoked as `npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"` with **no
team scope**.

Unlike `vercel pull`, `vercel build`, and `vercel deploy` — which run against the project link that an
earlier `vercel pull` writes into `.vercel/project.json` from `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID` — the
rollback steps do **not** `vercel pull` first. With no local project link and no `--scope`, the Vercel CLI
cannot resolve which team the token acts for and exits `Error: User not found (404)`. The manual job made it
worse: its env set only `VERCEL_TOKEN`, not the org/project ids at all. The net effect is a recovery path
that fails precisely when it is needed — the auto-rollback fires only because a deploy already failed, and a
404 there leaves the bad deployment live with no automatic revert.

This repo's standing pattern for "a safety property that must never silently regress" is a mechanical,
merge-blocking gate with a discriminating test (guard 3 Renovate-safety ADR-0042, guard 4 ruleset-drift
ADR-0045, guard 5 CLI-pin ADR-0048). The rollback-scope property had no such gate: the scope flag was simply
absent, and nothing stopped a future edit or a copy-paste into a new workflow from shipping another scopeless
`vercel rollback`.

## Decision

Two parts, in one change:

1. **Fix.** Pass `--scope "$VERCEL_ORG_ID"` on both `vercel rollback` invocations, and give the manual
   `rollback` job the `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` env it was missing, so both recovery paths can
   resolve the team and actually roll back.

2. **Guard.** Add a mechanical gate — `scripts/check-workflow-vercel-scope.mjs`, run as
   `npm run check:vercel-scope` — that scans `.github/workflows/*.yml` and FAILS if any `vercel rollback`
   invocation does not pass `--scope` (either `--scope <team>` or `--scope=<team>`). It is wired into the
   `release-deployment-safety` job in `gates.yml`, a required status check in
   `.github/rulesets/main-protection.json`, so a scopeless rollback can no longer merge.

The gate is scoped to `vercel rollback` deliberately (arch-encode: a specific, greppable negative rule beats
a vague "scope every vercel command"). `pull`/`build`/`deploy` resolve their team from the pulled project
link and legitimately carry no `--scope`; requiring it on them would over-flag working commands. `rollback`
is the one command here that runs without a prior `vercel pull`, so it is the exact invocation whose missing
scope broke recovery. The scanner joins shell backslash line-continuations, then splits each logical line into
command segments on the top-level `&&`/`||`/`;`/`|` operators (outside quotes) and strips trailing `# …`
comments, so a rollback is judged on its OWN command's `--scope` — a `--scope` on a neighbouring `vercel deploy`
or in a comment on the same line does not excuse a scopeless rollback. It errs toward over-flagging, never
under-flagging the recovery command, and it is proven by `test/workflow-vercel-scope.test.mjs` — the detection
fails if the check is neutralised (verifiable-quality-gates), including the precise scopeless-rollback
regression this ADR fixes and the neighbour-command/comment masking a fresh-context review surfaced.

## Considered alternatives

- **Just add `--scope` (no gate).** Rejected: the flag is a value anyone can drop again; on a no-human-approval
  deploy pipeline (ADR-0039) a scopeless rollback would ship silently and only surface during the next real
  incident, when the rollback 404s. "We fixed it once" is not "it cannot regress."
- **Require a `vercel pull` before every `vercel rollback` instead of `--scope`.** `vercel pull` establishes
  the project link that would also let rollback resolve the team, but it is an extra network step whose own
  failure would block recovery, and detecting "a pull precedes this rollback in the same job" needs job-level
  parsing. `--scope` is one explicit flag on the command that broke, verifiable by a line scan.
- **Scope every `vercel` command in the workflows.** Over-flags `pull`/`build`/`deploy`, which correctly rely
  on the pulled project link and carry no `--scope`. A broad rule would force noise onto working commands
  while adding nothing for the failure that actually happened.
- **A CODEOWNERS review requirement on the workflow files.** Still relies on a human noticing a missing flag
  on every workflow edit. A mechanical check catches it with no reviewer and no judgement.

## Consequences

- A scopeless `vercel rollback` cannot merge, so the "recovery path 404s when the deploy is already failing"
  failure cannot be reintroduced by an edit or a new workflow — it is structurally prevented, not just
  currently absent.
- Both recovery paths now resolve the team: the auto-rollback re-promotes the last good deployment on a smoke
  failure, and the manual break-glass dispatch works from a clean checkout.
- The gate is non-vacuous: it reports the number of `vercel rollback` invocations it checked, and passes a
  workflow set with zero rollbacks without a false "verified" claim.
- Honest limit: the gate proves `--scope` is **present** on every rollback's own command; it does not prove the
  scope value or the token is valid, nor that the rollback itself succeeds. A wrong/expired `VERCEL_TOKEN` or
  org id would still fail at run time — that residual is a secrets-configuration concern, not a workflow-shape
  one, and is verified only by actually exercising the manual `rollback` dispatch. The fix's live correctness is
  therefore `inferred` from Vercel's documented CI scope requirement until that dispatch is run. The segmenter is
  quote-aware but not a full shell: a separator or `#` buried in exotic nested quoting could over-split a segment
  and make the gate stricter (a false FAIL), never laxer — the under-flagging direction, where a scopeless
  rollback passes, is the one closed by the per-command split and the discriminating tests.

## Evidence ledger

| Claim | State | Source | Limitation |
|---|---|---|---|
| The gate fails a scopeless `vercel rollback` | proven | `test/workflow-vercel-scope.test.mjs` → "FAILS on a scopeless rollback (the ADR-0049 regression)" | fixture YAML stands in for a real workflow |
| The gate fails a scopeless rollback split across continuation lines | proven | same test → "FAILS on a scopeless rollback split across lines" | joins `\`-continuations, not a full shell parser |
| A `--scope` on a neighbouring command or in a comment does not excuse a scopeless rollback | proven | same test → "a --scope on a NEIGHBOURING command…", "…in a trailing comment…", "two rollbacks on one line…" (the fresh-context review's Finding 1) | quote-aware segmenter, not a shell; over-splits rather than under-flags |
| The gate does not flag `pull`/`build`/`deploy` (which carry no `--scope`) | proven | same test → "does not flag non-rollback vercel commands" | guards the `rollback` subcommand only |
| The check is non-vacuous (neutralising it flips the suite) | proven | mutation run: forcing `hasScope: true` → 6 of 10 cases fail; restored → 10/10 | run locally, not in CI history |
| Every current workflow passes the gate | observed | `npm run check:vercel-scope` → "all 2 `vercel rollback` invocation(s) … pass --scope" | greps the workflow text at this commit |
| The gate is merge-blocking | documented | `gates.yml` `release-deployment-safety` job runs `check:vercel-scope`; that job is required in `.github/rulesets/main-protection.json` | enforced live only once the ruleset is applied (ADR-0043) |
| `--scope "$VERCEL_ORG_ID"` is the correct fix for the 404 | inferred | Vercel CLI docs: CI runs need team scope via `--scope`/`VERCEL_ORG_ID`; user-approved fix shape | not yet exercised against the live account; confirm via the manual `rollback` dispatch |
