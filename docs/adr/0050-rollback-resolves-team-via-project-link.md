# 0050. `vercel rollback` resolves its team from the pulled project link, not `--scope` (structural guard 6, supersedes ADR-0049)

Date: 2026-12-06

## Status

Accepted. Supersedes [ADR-0049](0049-guard-vercel-rollback-scope.md).

## Context

ADR-0049 fixed a failing `vercel rollback` by adding `--scope "$VERCEL_ORG_ID"` to both rollback invocations
(the auto-rollback step and the manual break-glass job) and shipped a gate that *required* `--scope` on every
rollback. That decision was made from the CLI docs — `inferred`, not exercised against the live account, and
the ADR-0049 evidence ledger said so.

The live production deploy run **47603167371** (commit a506dbe) exercised it and disproved it. The sequence:

- `vercel pull`, `vercel build`, and `vercel deploy` all **succeeded** — the app went live. `vercel deploy`
  carries no `--scope`; it resolved the team from the `.vercel/project.json` link that the step's own
  `vercel pull` had just written.
- The smoke test failed (Vercel Deployment Protection returned 302; a separate, user-side concern).
- The auto-rollback then ran `vercel rollback --yes --scope "$VERCEL_ORG_ID" --token=…` and **failed** with
  `Error: Not able to load user because of unexpected error: User not found. (404)`.

The decisive facts: (1) the **same token** had deployed successfully seconds earlier, so the token is valid and
authorized; (2) the auto-rollback step runs in the **same `deploy` job** as the deploy step, so the
`.vercel/project.json` link was already present when it ran. The only difference between the command that worked
(`vercel deploy`, no `--scope`) and the command that 404'd (`vercel rollback`, with `--scope "$VERCEL_ORG_ID"`)
is the team-id `--scope`. Passing a `team_…` id to `--scope` makes the CLI resolve the scope by a user/team
lookup that 404s; resolving from the project link does not. So ADR-0049's premise ("the rollback 404s *because*
it lacks `--scope`") was backwards: the team-id `--scope` is the cause, and the gate that *required* it was
enforcing the broken shape.

ADR-0049's own "considered alternatives" had noted that a `vercel pull` before the rollback would also let it
resolve the team, but rejected it as an extra network step. The live evidence now makes the pulled-link path the
*only* one proven to work with this token.

## Decision

Two parts, in one change, inverting ADR-0049:

1. **Fix.** Resolve the rollback's team from the pulled project link, the mechanism `vercel deploy` already
   uses, and pass **no** `--scope`:
   - **Auto-rollback step** (in the `deploy` job): drop `--scope`. The deploy step earlier in the same job
     already ran `vercel pull` and wrote `.vercel/project.json`, and the smoke step only runs after that deploy
     succeeded, so the link is always present. No redundant `vercel pull` is added here on purpose — an extra
     network call whose own failure would block the latency-critical auto-revert is a cost with no benefit.
   - **Manual `rollback` job** (no earlier pull in that job): run `vercel pull` first (it writes the link from
     `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID`, no repo checkout needed), then `vercel rollback` with no `--scope`.
     The extra pull is acceptable here because this path is human-initiated and watched.

2. **Guard (inverted).** Replace guard 6. `scripts/check-workflow-vercel-rollback.mjs`
   (`npm run check:vercel-rollback`) scans `.github/workflows/*.yml` and FAILS if any `vercel rollback`
   (a) passes `--scope` (any `--scope <team>` / `--scope=<team>`), or (b) has no `vercel pull` before it in the
   **same job**. Together these force every rollback to resolve its team from a pulled link, never a team-id
   scope. It is wired into the `release-deployment-safety` job in `gates.yml`, a required status check in
   `.github/rulesets/main-protection.json`, so the broken shape can no longer merge.

The gate renames from `check:vercel-scope` (ADR-0049) to `check:vercel-rollback` so the name matches the
inverted invariant; the script and test rename alongside it.

The job-scoping of condition (b) is deliberate: the auto-rollback legitimately relies on the deploy step's
`vercel pull` in the same job, so a pull in a *different* job, or one that appears *after* the rollback, does not
satisfy it. The scanner reads job boundaries from indentation under `jobs:` and judges each rollback on its own
command segment (quote-aware split on `&&`/`||`/`;`/`|`, trailing `#` comment stripped), carrying forward the
ADR-0049 hardening so a `--scope` on a neighbouring command or in a comment neither excuses nor falsely fails a
rollback.

## Considered alternatives

- **Keep `--scope` but pass the team *slug* instead of the `team_…` id.** The slug might resolve where the id
  404s, but it is another `inferred` value to get right, it diverges from how `deploy`/`build`/`pull` already
  resolve the team in this same workflow, and it leaves a second way to do one thing. The pulled-link path is
  the one proven to work with this token in this run.
- **Keep ADR-0049's guard (require `--scope`).** Rejected: the live run proved that shape 404s. A gate that
  enforces the broken shape is worse than no gate.
- **Add a redundant `vercel pull` to the auto-rollback step too.** Rejected for the auto path: the link is
  already present from the deploy step, and an extra network call whose failure would block the auto-revert adds
  risk with no benefit. The manual job needs its own pull only because it has no earlier one.
- **Drop the guard entirely and just fix the commands.** Rejected: on a no-human-approval deploy pipeline
  (ADR-0039) the broken shape would ship silently and only surface at the next real incident. "We fixed it
  once" is not "it cannot regress."

## Consequences

- Both recovery paths now resolve the team the proven way. The auto-rollback re-promotes the last good
  deployment on a smoke failure using the deploy step's link; the manual dispatch pulls its own link first.
- A `vercel rollback` that carries `--scope` or lacks a preceding `vercel pull` in its job cannot merge, so the
  404-on-rollback failure cannot be reintroduced by an edit or a new workflow.
- The gate is non-vacuous: it reports how many `vercel rollback` invocations it checked and passes a workflow
  set with zero rollbacks without a false "verified".
- Honest limits: the gate proves the *shape* (no `--scope`, a pull precedes in the job); it does not prove the
  rollback *succeeds* at run time — a wrong/expired token or a Vercel outage would still fail, and that is a
  secrets/runtime concern verified only by exercising the manual `rollback` dispatch. The fix's live
  correctness is `inferred` from the live deploy evidence (the same token + pulled link deployed successfully in
  the failing run) until a rollback dispatch is actually run. The scanner reads job boundaries from indentation,
  not a full YAML parser. A fresh-context review of this change found two under-flag holes in an earlier draft —
  a job key with a trailing inline comment (`rollback:  # manual`) skipped the per-job reset, and a literal
  `vercel pull` outside a `run:` command (e.g. in a step `name:`) was miscredited as a pull — both of which could
  let a pull-less rollback pass. Both are now closed (comment-stripped job-key detection; pull/rollback credited
  only in `run:` command context) and are asserted as FAILs by the discriminating test. The residual is bounded:
  a `#`/separator buried in exotic nested quoting, or an unusual indentation, can only over-split or force a
  false FAIL (stricter), never let a `--scope` or a pull-less rollback through.

## Evidence ledger

| Claim | State | Source | Limitation |
|---|---|---|---|
| A team-id `--scope` is the cause of the rollback 404 | observed | live run 47603167371: deploy (no `--scope`) succeeded, rollback (`--scope "$VERCEL_ORG_ID"`, link present) 404'd, same token | one run; the 302 smoke failure is a separate, user-side cause |
| The gate fails a rollback that carries `--scope` | proven | `test/workflow-vercel-rollback.test.mjs` → "FAILS the live bug: a team-id --scope even with a preceding pull" | fixture YAML stands in for a real workflow |
| The gate fails a rollback with no `vercel pull` before it in the same job | proven | same test → "FAILS a scopeless rollback with no pull…", "…pull in a different job", "…pull after the rollback" | job boundaries read from indentation, not a full YAML parser |
| A `--scope` on a neighbouring command or in a comment neither excuses nor falsely fails a rollback | proven | same test → the two "Finding 1" cases | quote-aware segmenter, not a shell; over-splits rather than under-flags |
| A job key with a trailing inline comment still resets per-job pull state; a `vercel pull` outside a `run:` command is not credited | proven | same test → "FAILS a pull-less rollback even when the job key carries an inline comment", "…whose only 'vercel pull' is in a step name" (the fresh-context review's two under-flag vectors) | indentation-based job boundaries, not a full YAML parser |
| The fixed workflows pass the gate | observed | `npm run check:vercel-rollback` → "all 2 `vercel rollback` invocation(s) … resolve the team from a pulled project link" | greps the workflow text at this commit |
| The check is non-vacuous (neutralising it flips the suite) | proven | mutation: forcing both conditions off → 7 of 14 tests fail; restored → 14/14 | run locally, not in CI history |
| The gate fails closed on an unreadable workflows dir | proven | `node scripts/check-workflow-vercel-rollback.mjs --dir .github/does-not-exist` → ENOENT, exit 1 | — |
| The gate is merge-blocking | documented | `gates.yml` `release-deployment-safety` runs `check:vercel-rollback`; required in `.github/rulesets/main-protection.json` | enforced live only once the ruleset is applied (ADR-0043) |
| Resolving from the pulled link is the correct fix for the 404 | inferred | the same token + pulled link ran `vercel deploy` successfully in the failing run; Vercel CLI resolves team from `.vercel/project.json` | not yet exercised on `vercel rollback` against the live account; confirm via the manual `rollback` dispatch |
