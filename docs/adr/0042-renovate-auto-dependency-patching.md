# 0042. Renovate auto dependency patching (keep dependencies current and non-vulnerable, hands-off)

Date: 2026-12-02

## Status

Accepted

## Context

The pre-merge `check (dependencies)` job runs `npm audit --audit-level=high --omit=dev`. It **blocks** a
merge on a high/critical advisory in a shipped dependency — but it never **fixes** one. On the no-human
auto-deploy pipeline (ADR-0039) that asymmetry bites twice:

1. **A known advisory becomes a merge wall.** `docs/TODO.md` records a transitive advisory that "block[s]
   every merge" until a human bumps it by hand. With the human reviewer deliberately removed from the merge
   path, nobody is assigned to notice. `release-deployment-safety` names this exact failure: "do not let a
   deploy become an outage or a lockout."
2. **Stale dependencies rot silently.** Nothing proactively raises a patch. The repo drifts behind upstream
   until an advisory (or an incompatibility) forces a scramble.

This is the **third of the four structural guards** the team asked for to make the pipeline "structurally
hard to fail" (guard 1: post-deploy smoke + rollback, ADR-0040; guard 2: migration shadow-apply, ADR-0041).
Its job: keep dependencies current and non-vulnerable **without a human in the loop for the safe cases**,
while never letting an automated bump reach production unreviewed when it could break something.

Open points this decision resolves:

1. Who opens the patch PRs, and what merges them with no human watching — safely?
2. How do we guarantee an auto-merge never lands ahead of the CI the pipeline already trusts?
3. Which updates are safe to auto-merge, and which must a human still see?
4. How does this interact with the branch-protection ruleset (not yet applied; guard 4's prerequisite)?
5. What is explicitly still NOT covered?

## Decision

Adopt **Renovate** (the hosted Mend Renovate GitHub App) driven by a committed, safety-validated
`renovate.json`. No application code changes; one config file plus a tested gate.

### A. Renovate opens the PRs; GitHub-native auto-merge lands the safe ones (resolves 1, 2)

- `platformAutomerge: true` routes every auto-merge through **GitHub's native auto-merge**, which holds the
  PR until the branch-protection required status checks pass. Renovate never merges ahead of CI. Even before
  the ruleset is applied (point 4), Renovate's own fallback merge still waits for a green branch status
  (`ignoreTests` is left at its default `false`), so a red bump is never merged in either state.
- `automergeStrategy: "squash"` matches how every guard PR has merged (one squashed commit on `main`).
- `dependencyDashboard: true` makes held-back updates (majors, anything that fails CI) **visible** on a
  single tracking issue rather than silently dropped.

### B. Auto-merge only the safe update classes; a human sees the rest (resolves 3)

The `packageRules` are an explicit allow-list, strongest-safety-first:

- **patch / pin / digest, any dependency → auto-merge.** The lowest-risk bumps.
- **devDependency minor → auto-merge.** Build/test tooling, never shipped to users.
- **production (shipped) dependency minor → PR only, no auto-merge.** A human looks at anything that reaches
  users at runtime.
- **major (any dependency) → PR only, `automerge: false` explicitly, labelled `major-review`.** Every
  breaking bump gets a human. The explicit `false` is **defense in depth** on top of the non-major
  allow-list — a future edit that loosens a rule still cannot auto-merge a major past it.
- **`vulnerabilityAlerts` → enabled, un-scheduled, `minimumReleaseAge: 0`, auto-merge.** Security fixes jump
  the weekly schedule and the 3-day maturity delay and land as soon as CI is green. **This is the direct fix
  for the `check (dependencies)` gap** — the advisory that used to wall every merge now gets a patch PR that
  merges itself.
- **`lockFileMaintenance` → weekly, auto-merge.** Keeps transitive deps fresh between direct bumps.
- Global `minimumReleaseAge: "3 days"` lets a freshly-published version be yanked before we adopt it;
  `schedule: before 6am on monday` + `prConcurrentLimit`/`prHourlyLimit` batch the noise. Security updates
  override all three.

### C. The config can never silently drift unsafe (a tested gate)

`scripts/check-renovate-safety.mjs` validates the committed `renovate.json` against the four safety
invariants: `platformAutomerge` on; `ignoreTests` not set **anywhere** (top level, a `packageRule`, or a
sub-block); **no major auto-merge** — where a rule counts as major-enabling if it auto-merges AND an absent
`matchUpdateTypes` (which matches every type, major included) is treated as unsafe, not just an explicit
`["major"]` — plus no global auto-merge and an explicit major `automerge:false` rule as defense in depth; and
the guard actually enabled and visible (vulnerability alerts + dashboard + at least one auto-merge rule, so it
is never a vacuously-"safe" config that patches nothing). It is wired as `npm run check:renovate` into the
`skill (release-deployment-safety)` CI job (guarded: runs only when `renovate.json` exists) and its detection
logic is proven by `test/renovate-safety.test.mjs` in the `test` gate (verifiable-quality-gates). A config
edit that breaks any of these enforced invariants turns the gate red. (The "absent `matchUpdateTypes` is
major-enabling" and "per-rule `ignoreTests`" cases were holes caught by the fresh-context review before this
shipped — an unrestricted `automerge:true` rule previously passed; both are now covered by a mutation test.)

### Options considered

1. **Renovate hosted app + committed config + a safety gate (chosen).** Best grouping/scheduling control, a
   `dependencyDashboard`, native-auto-merge integration, and vulnerability-alert auto-merge. The config lives
   in-repo and is held to its safety invariants by a tested gate, so the policy is reviewable and cannot drift.
2. **GitHub Dependabot.** Rejected as the primary: it covers security + version updates and can auto-merge
   (via a workflow), but its grouping, scheduling and update-type targeting are coarser than Renovate's
   `packageRules`, and there is no first-class dependency dashboard. For the fine-grained "auto-merge these
   classes, hold these, fast-track security" policy this guard needs, Renovate fits better. (Dependabot stays
   a viable fallback if the Renovate app is ever unavailable — the safety gate is Renovate-specific, so a
   switch would need its own ADR.)
3. **Self-hosted Renovate (CI-run).** Rejected: it adds a scheduled workflow + a token to maintain for no
   behavioural gain over the hosted app on a single small repo. Revisit only if org policy forbids the app.
4. **Auto-merge everything, majors included.** Rejected outright: a breaking major reaching production with
   no human is exactly the outage this guard exists to prevent. The safety gate forbids it mechanically.
5. **Status quo — manual bumps + the audit wall.** Rejected: that *is* the lockout failure in the Context.

## Consequences

- **Dependencies stay current and advisories self-heal, hands-off.** `[inferred]` from the Renovate config
  semantics (platformAutomerge waits for required checks; the vulnerabilityAlerts override fast-tracks
  security fixes) + the committed `renovate.json`; reaches `[observed]` only once the Renovate app is
  installed on the repo and raises/merges a first PR — **not yet exercised** (the app is not installed; see
  the enabler in `docs/TODO.md`).
- **The config's safety is proven now.** `[proven]` `node --test test/renovate-safety.test.mjs` — auto-merging
  a major, a global automerge, a missing major-false rule, `platformAutomerge:false`, `ignoreTests:true`, a
  missing/disabled `vulnerabilityAlerts`, `dependencyDashboard:false`, and a no-auto-merge-anywhere config all
  yield `ok:false`, while the real committed config yields `ok:true`. Re-runnable in CI via the `test` gate and
  `npm run check:renovate`.
- **The `check (dependencies)` lockout is addressed** at its root: security advisories now get an
  auto-merging patch PR instead of only blocking merges.
- **Interaction with the ruleset (resolves 4).** Auto-merge is **safe in both states**. With branch
  protection applied (after `scripts/apply-ruleset.sh`, guard 4's prerequisite), GitHub native auto-merge
  waits for the required checks. Before it is applied, Renovate's own merge still waits for a green branch
  status, and the gate now forbids `ignoreTests` **anywhere** in the config (not just top level), so that
  branch-status wait cannot be silently disabled on a rule. Neither state can merge a red bump. `[inferred]`
  from Renovate's documented auto-merge behaviour; the "waits for required checks" half strengthens to
  `[observed]` only once the ruleset is applied and a real PR is held on a pending check.
- **Ordering vs guard 4.** This guard adds `renovate.json` (new) and does not touch the committed ruleset, so
  it lands before `apply-ruleset.sh` is run, like guards 1–2. Guard 4 (ruleset drift-detector) remains last.
- **Residual — the app must be installed.** `renovate.json` is **inert until the Renovate GitHub App is
  installed** on the repo/org by an admin (same inert-until-configured posture as `deploy-production.yml`).
  Until then the gate still protects the config, but no PRs are raised. `[documented]`; tracked in
  `docs/TODO.md`.
- **Residual — auto-merge trusts the test suite.** An auto-merged patch is only as safe as the CI that gates
  it. A bug a green build does not catch could auto-merge. This is the same trust the whole no-human pipeline
  already places in the checks (ADR-0039); majors and shipped-dep minors are deliberately excluded from
  auto-merge for exactly this reason. `[documented]`
- **Reversible.** Deleting `renovate.json` (or uninstalling the app) restores the status-quo manual-bump
  behaviour with no other change. `[observed]` — the guarded CI step self-skips when the file is absent.

## Evidence ledger

| Claim | State | Re-runnable source | Limitation |
|---|---|---|---|
| The committed config holds every auto-patching safety invariant | `proven` | `node scripts/check-renovate-safety.mjs --check renovate.json`; `node --test test/renovate-safety.test.mjs` | Validates the config's shape, not Renovate's live behaviour |
| The safety gate rejects every unsafe config shape it asserts | `proven` | `test/renovate-safety.test.mjs` (explicit-major automerge, an UNRESTRICTED automerge rule with no matchUpdateTypes, a matchDepTypes-only automerge rule, a mixed `["minor","major"]` rule, global automerge, no major-false rule, platformAutomerge off, top-level AND per-rule ignoreTests, no vuln alerts, dashboard off, a non-object config, and no automerge anywhere all fail) | Covers the invariants the validator asserts, not every possible unsafe Renovate option |
| Auto-merge never lands ahead of CI | `inferred` | `platformAutomerge:true` + `ignoreTests` default `false`; Renovate auto-merge docs | Not yet observed on a real Renovate-raised PR |
| Majors never auto-merge | `proven` (config) | the `matchUpdateTypes:["major"] automerge:false` rule + the gate's major check | A human must still actually review the major PR the dashboard surfaces |
| Security advisories self-heal | `inferred` | `vulnerabilityAlerts` enabled + `osvVulnerabilityAlerts` + auto-merge override | Depends on an upstream fix existing; not observed until the app runs |
| The guard end-to-end (PRs raised + merged) works | `not-assessed` | Would need the Renovate app installed on the repo | App not installed; config inert until an admin enables it |
