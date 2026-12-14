# 0046. Heal the transient `supabase start` port-bind flake with one resilient launcher

Date: 2026-12-04

## Status

Accepted

## Context

Four workflow jobs boot a real local Supabase stack in CI, and a fifth does so on the production
deploy path:

- `e2e (full stack)` and `e2e (full stack · safe sessions)` (`.github/workflows/e2e.yml`) — the
  merge-blocking full-stack acceptance suites.
- `db-tests` and `function-tests` (`.github/workflows/database.yml`) — the pgTAP and served
  edge-runtime suites.
- the shadow-apply migration gate (`.github/workflows/deploy-production.yml`, ADR-0041) — the
  fail-closed pre-flight that runs **before every production migration push**.

Each ran a bare `supabase start`. That command intermittently fails on shared GitHub-hosted runners
with:

```
failed to bind host port 0.0.0.0:54322/tcp: address already in use
```

The Supabase CLI occasionally leaves a half-started container holding one of its **fixed** local
ports (54321–54324, see `supabase/config.toml`) after an internal health-check retry; the real bind
then fails and the CLI rolls the whole stack back (`Starting database…` → `Stopping containers…` →
bind error). The job dies on a flake that has nothing to do with the change under test. This is a
recurring failure — it blocked PR #89's `e2e (full stack · safe sessions)` check on run
47459680812, and the same class recurs across PRs. Under the "structurally hard to fail" mandate and
the auto-deploy pipeline (ADR-0039), a flaky stack boot on the deploy path can also fail a deploy for
a reason unrelated to the code.

The jobs run on separate, isolated runners, so this is **not** cross-job port contention; it is the
CLI's own start-time race. Nothing about the change under test can prevent it, and a bare
`supabase start` offers no recovery: one transient bind failure = one red job.

## Decision

Introduce **one** resilient launcher, `scripts/ci-supabase-start.sh`, and route **every** CI Supabase
boot through it (`bash scripts/ci-supabase-start.sh` replaces each bare `supabase start`). The
launcher:

1. **Starts from a guaranteed-clean slate** — runs `supabase stop --no-backup` (tolerating the
   "nothing is running" non-zero) before each start attempt, so no stale container can be holding a
   fixed port when it binds.
2. **Retries a transient failure** — on a failed `supabase start`, tears the stack down and retries,
   up to `ATTEMPTS` times (default 3; `SUPABASE_START_ATTEMPTS` overrides). A bind race clears on a
   clean retry.
3. **Is bounded and fails loud** — after `ATTEMPTS` failures it stops, tears down, and exits non-zero
   with a distinct `::error::… not a transient flake` message. A reproducible start failure is a real
   problem and must not be retried into a hang or hidden behind a green check.

**One owner, not an inline fix per job.** Five identical start steps, healed inline, would leave four
copies to drift and any un-patched site to keep flaking. A single script is the sole owner of "how CI
starts Supabase"; a source-contract test asserts no workflow still runs a bare `supabase start`, so a
future job cannot silently reintroduce the un-healed form.

### Considered alternatives

- **Re-run the failed job by hand.** Rejected: it is manual, it does not stop recurrence, and it is
  exactly the "keeps doing the same thing" toil this closes.
- **Inline `stop && start || retry` in each of the five steps.** Rejected: duplication that drifts;
  the boundary/ownership red flag (one fact — how we start Supabase — written in five places).
- **Randomise the local ports per job.** Rejected: the ports are fixed in `supabase/config.toml` and
  referenced by `NEXT_PUBLIC_SUPABASE_URL` and the key-export steps; per-job port remapping is far
  more surface area than healing the transient, for no extra reliability on isolated runners.
- **Pin/upgrade the CLI to dodge the race.** Rejected as a sole fix: the version is already pinned
  (3.2.0) for the separate rate-limit flake; the bind race is not version-gated, and a clean-slate
  retry heals it regardless of CLI version.

## Consequences

- A single transient `supabase start` bind failure now self-heals instead of failing the job, in
  every CI Supabase boot including the production deploy's shadow gate.
- The behaviour is **proven** mechanically by `test/ci-supabase-start.test.mjs` (a stubbed `supabase`
  that fails N times then succeeds): clean-slate ordering (`stop` before every `start`), self-heal of
  a transient failure, and a bounded, loud exit on persistent failure. The test is wired into the
  `test` suite (`npm test`), a required check.
- **Honest limit (skeptical-audit).** This cannot make a Docker port race *impossible*; it makes a
  single transient bind failure recover. A persistent/reproducible start failure still fails the job,
  by design. Evidence: the control flow is `proven` by the test above; the real flake's disappearance
  across subsequent CI runs is `observed`, not provable up front. The launcher runs real `supabase`
  only in CI, so that path stays `not-assessed` by the unit suite and is validated by live CI runs.
- Slowest-case cost: a doomed boot now takes up to `ATTEMPTS` starts before the job fails, trading a
  little wall-clock on a genuine failure for not failing on a flake. Bounded, so never a hang.

## Evidence ledger

| Claim | State | Source | Limitation |
|---|---|---|---|
| The launcher stops before every start (clean slate) | proven | `test/ci-supabase-start.test.mjs` → "clean start" + "self-heals" ordering asserts | stub stands in for real CLI |
| A transient start failure self-heals | proven | same test → "self-heals a transient bind flake" | control flow only |
| Retry is bounded and fails loud | proven | same test → "bounded and loud" (exactly `ATTEMPTS` starts, non-zero exit) | — |
| Every CI Supabase boot routes through the launcher | proven | same test → "the five CI start sites call the shared helper" (no bare `supabase start`) | greps workflow text |
| The real bind flake stops recurring in CI | not-assessed → observed | subsequent CI runs of the full-stack / database / deploy jobs | cannot be proven before those runs |
