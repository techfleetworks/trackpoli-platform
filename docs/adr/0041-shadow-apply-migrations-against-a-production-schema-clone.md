# 0041. Shadow-apply migrations on a real Supabase stack before the real production push

Date: 2026-12-02

## Status

Accepted

## Context

ADR-0039 made a merge to `main` auto-apply the pending Supabase migrations to **production** with no human
approval. That ADR recorded **KNOWN GAP 2**: the pre-merge migration-safety gate (`check:migrations`) is a
**regex statement linter, not a SQL parser** — it blocks destructive/lock-taking *patterns*, but it cannot
prove a migration actually **executes**. Under approval-free auto-apply, a migration that fails to execute
would **half-apply to production** (a partial, possibly table-locking migration) with only the manual
rollback to recover. This is the third structural guard the team asked for.

The TrackPoli migrations depend on Supabase's **managed schemas**: `001_profiles_helpers.sql` has
`references auth.users (id)`, `extensions.citext`, `auth.uid()` and `auth.jwt()`; `005_rls_policies.sql`
uses `auth.uid()`. A shadow target that lacks those schemas cannot even load the migrations, let alone prove
they execute.

Open points this resolves:

1. How do we prove a pending migration executes before prod is touched?
2. On what, without standing up a staging environment (ADR-0015: production only, no staging)?
3. What happens if the check itself is wrong, given it guards the no-human auto-deploy path?

## Decision

Add a **fail-closed shadow-apply pre-flight** to the `deploy` job in `deploy-production.yml`, before the real
`supabase db push` to production, that applies **every** migration to a **real local Supabase stack**.

- **Shadow against a real Supabase stack (resolves 1, 2).** `supabase start` boots the real local stack —
  which provides the managed `auth` / `extensions` / `storage` schemas the migrations reference — and
  `supabase db reset` applies **every** migration (001–current) plus seed to it. A migration that fails to
  execute makes `db reset` exit non-zero, which fails the deploy **before** the real push. This reuses the
  exact pattern `database.yml` already runs at PR time, now moved onto the production-deploy critical path.
- **Verify, don't trust (resolves 3, F2).** After the reset, `supabase migration list` is parsed by
  `scripts/shadow-apply.mjs --assert-applied` and we assert every on-disk migration shows as applied — **and
  that the parse matched something at all**. A `migration list` whose format drifted so no row matched must
  **fail**, not vacuously pass (the F2 guard caught in review). The stack is stopped in an `if: always()`
  cleanup step.
- **Inert until configured (ADR-0015 posture).** The whole `deploy` job already self-skips until
  `PRODUCTION_SUPABASE_PROJECT_REF` is set, so the shadow step does not run on an unprovisioned repo.
- **The tested core vs the live shell.** The pure decision logic — parsing `supabase migration list`,
  reading the on-disk migration versions, and the `assertApplied` verdict (including the F2 no-vacuous-pass
  guard) — lives in `scripts/shadow-apply.mjs` and is **proven** by `test/shadow-apply.test.mjs`
  (verifiable-quality-gates). The `supabase start`/`db reset` **shell** runs only on a real stack, so its
  live behavior is `not-assessed` until the first real production deploy. The guard is **fail-loud in the
  safe direction**: if the shadow mechanics are wrong when prod goes live, the deploy **blocks** (red run)
  rather than letting a bad migration reach prod. Worst case is "deploy blocked until the shadow step is
  fixed," not "production half-migrated."

### Options considered

1. **Shadow-apply on a real local Supabase stack (`supabase start` + `db reset`) (chosen).** Has the managed
   schemas the migrations need, proves execution, needs no standing environment, fail-closed and inert. The
   `supabase` shell is untestable until prod exists, accepted because the failure direction is safe. **HONEST
   LIMIT:** it proves the migrations **execute** on real Supabase; it does **not** reproduce production's
   specific schema drift or data — a migration broken only against prod's live state (drift, or a data-
   dependent backfill) is not caught here. That residual needs a branch DB, rejected below.
2. **Shadow against a bare `postgres:15` loaded from a prod-schema dump (originally drafted, REJECTED in
   fresh-context review before it shipped).** A bare Postgres **cannot load the schema**: `supabase db dump`
   omits the Supabase-managed schemas, so the first `references auth.users` / `extensions.citext` statement
   errors on load, and the guard would **red-line every deploy**. The review flagged this as a HIGH finding
   (the guard would be worse than useless — it would block all deploys). Rejected and replaced with option 1.
3. **A full staging / throwaway Supabase branch database that migrations land on first.** The most faithful
   option (it reproduces prod drift + data). Rejected: the standing decision is **production only, no
   staging** (ADR-0015). Accepting it would reverse ADR-0015 and add a standing environment to maintain. The
   named residual of option 1 (no prod-specific drift/data) is the price of keeping that decision.
4. **Rely on `database.yml`'s PR-time `supabase db reset` only.** Rejected: it runs at **PR** time, not on
   the production-deploy path, so a migration merged green but then broken by a later merge-order interaction
   is not re-proven immediately before the real push. Moving the same check onto the deploy job closes that.
5. **`supabase db push --dry-run` before the real push.** Rejected: `--dry-run` lists pending migrations but
   does **not execute** them, so it proves nothing the linter does not already.

## Consequences

- **A migration that fails to execute now fails on the shadow stack, before prod.** `[inferred]` from the
  `supabase db reset` semantics (non-zero on a failed statement) + `set -euo pipefail`; the end-to-end live
  path is `not-assessed` until a real deploy runs it (deploy job self-skips until the prod ref/secrets are
  set, and Actions secrets are 403 to a non-admin token).
- **The parse/assert logic is proven now.** `[proven]` `node --test test/shadow-apply.test.mjs` — the parser
  reads both the box-drawing and plain-pipe `migration list` formats, `assertApplied` fails on an unapplied
  migration, and the F2 case fails when the parse matched nothing while migration files exist. Re-runnable in
  the `test` gate.
- **No production data in CI.** `[observed]` the shadow stack is a **fresh local** Supabase (`db reset` +
  seed), seeded only from the repo's own `supabase/seed.sql`; it never connects to or dumps production.
- **KNOWN GAP 2 (ADR-0039) is closed for migration *execution*.**
- **Residual — production-specific drift and data are not reproduced.** The local stack proves the migrations
  execute on real Supabase from a clean state; it does **not** catch a migration that breaks only against
  prod's live schema drift or real data (a value that violates a new constraint, volume that locks). That
  would need option 3 (a branch DB), rejected per ADR-0015. `check:migrations` still flags the risky
  *patterns*. `[documented]`
- **Residual — the live shell is unvalidated until the first prod deploy.** The `supabase start` / `db reset`
  / `migration list --db-url` mechanics on the pinned CLI, on the deploy critical path, are `not-assessed`;
  tracked in `docs/TODO.md` to validate on the first real production deploy. Fails loud, not silent, if wrong.
- **Slower deploys.** The deploy job now boots a local Supabase stack and applies all migrations before the
  real push — a few minutes. Acceptable for a production deploy that is otherwise unreviewed. `[inferred]`
- **Reversible.** Removing the shadow step + the stop step restores the ADR-0039 direct-push behavior.

## Evidence ledger

| Claim | State | Re-runnable source | Limitation |
|---|---|---|---|
| The applied-set is parsed correctly from `migration list` | `proven` | `node --test test/shadow-apply.test.mjs` | Fixtures encode the CLI's table format; a future format change needs a parser update (caught by the F2 guard) |
| `assertApplied` fails when a migration is not applied | `proven` | `test/shadow-apply.test.mjs` "detects a partial reset" | Logic-level; does not exercise the real CLI |
| `assertApplied` fails (not vacuously passes) when the parse matched nothing while files exist | `proven` | `test/shadow-apply.test.mjs` "F2: no vacuous pass" | Guards against an undetected `migration list` format drift |
| A bare Postgres cannot be the shadow target | `observed` | `supabase/migrations/001_profiles_helpers.sql` (`references auth.users`, `extensions.citext`) + `supabase db dump` omits managed schemas | Why option 2 was rejected |
| The shadow stack holds no production data | `observed` | the step runs `supabase start` + `db reset` on a fresh local stack; it never dumps or connects to prod | Trusts `db reset` to seed only from `supabase/seed.sql` |
| The shadow proves prod execution end to end | `not-assessed` | would need a real production deploy | Deploy job self-skips until secrets/var set; validate on first prod deploy |
| The shadow does not reproduce prod-specific drift/data | `documented` | local `db reset` is a clean apply, not a prod clone | Accepted residual of keeping ADR-0015 (no staging) |
| A broken shadow mechanic fails safe (blocks, not bad-apply) | `inferred` | `set -euo pipefail` + step ordering (shadow before the real push) | Not yet exercised on a real failed stack boot |
