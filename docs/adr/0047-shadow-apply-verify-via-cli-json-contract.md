# 0047. Verify shadow-apply against the CLI's JSON contract, and pin the Supabase CLI repo-wide

Date: 2026-12-05

## Status

Accepted

## Context

The production deploy runs a fail-closed shadow-apply gate (ADR-0041): before the real `supabase db
push` to production, it boots a real local Supabase stack, applies every migration with `supabase db
reset`, then cross-checks that every on-disk migration registered as applied. That cross-check is the
tested core, `scripts/shadow-apply.mjs`: it parsed the output of `supabase migration list` and
asserted every on-disk migration appears, with an F2 guard that FAILS (rather than passing vacuously)
when the parse matches nothing while migration files exist.

**Every production deploy was failing at this gate.** On run 47480948102 (the merge of #89), and the
two prior `main` deploys, the step died with:

```
SHADOW-APPLY FAIL: parsed 0 migrations from `supabase migration list` but 12 migration file(s) exist
on disk — the list format may have changed; refusing to pass vacuously.
```

The migrations themselves applied cleanly (`db reset` listed all 12), and the resilient launcher
(ADR-0046) booted the stack on the first attempt. The failure was the **cross-check parser**: it reads
the *human-facing* `supabase migration list` table, and the Supabase CLI reshaped that table's
rendering between releases.

Root cause, confirmed against supabase/cli source at the relevant tags:

- The CLI is mid-rewrite (a legacy TypeScript command path, a Go path, and a 4.x line in
  pre-release). `migration list` now renders a Glamour-styled markdown table — a leading border
  column and backtick-wrapped cells (`` |`001`|`001`|`001`| ``) — not the plain pipe/box table the
  parser expected. Every data row's first split cell is empty, so the parser matched **zero** rows and
  the F2 guard fired. The F2 guard worked exactly as designed: it failed safe (production was never
  touched), but it turned a cosmetic CLI change into a hard block on all deploys.
- The gate's setup used `supabase/setup-cli@v1` with `version: latest`, so the CLI floated. `latest`
  resolved to a newer line (v3.5.0 at the time of the failure) than the e2e/database jobs, which were
  already pinned to `3.2.0`. ADR-0046 asserted the CLI was "already pinned (3.2.0)", but that was only
  true for two of the five boot sites; the deploy path and two others floated.

A table rendered for humans is a **presentation surface** the CLI deliberately changes for UX. Parsing
it couples a production safety gate to a contract the CLI never promised to keep.

## Decision

Two changes, both required.

1. **Parse the CLI's stable automation contract, not the table.** `supabase migration list
   --output-format json` emits a machine contract: a JSON object with a top-level `migrations` array
   of `{ local, remote, time }`, where `local`/`remote` is the version string or `""` when that side
   is absent (connect/info lines go to stderr; stdout carries only the object). `scripts/shadow-apply.mjs`
   now parses that JSON. The verdict logic keeps the F2 no-vacuous-pass guard; the F2b guard is
   strengthened from a count check to a **by-value** match (the parsed `local` versions must equal the
   on-disk migration versions exactly, not merely in number — judge-arch L1), so a parse that lists the
   right *number* of rows for the wrong *versions* cannot pass while an on-disk migration goes unverified.
   The deploy step calls `--output-format json` and writes `shadow-list.json`.

2. **Pin the Supabase CLI repo-wide to `3.2.0`.** Every `supabase/setup-cli@v1` now pins `version:
   3.2.0` (deploy-production, deploy-staging, and the `database` db-tests job join the already-pinned
   e2e full-stack and `database` function-test jobs). A floating CLI is what let the output drift onto
   the deploy path silently; one pinned version makes CI deterministic and means the JSON contract is
   fixed to the version its parser and tests were verified against. The pin is bumped deliberately,
   re-verifying the JSON contract when it moves.

The JSON shape was verified against supabase/cli v3.2.0 source: the `migration list` handler emits
`output.success("Migrations listed", { migrations: rows })` in non-text mode, `MigrationListRow` is
`{ local, remote, time }`, and the JSON output layer serialises `{ ...data, message }` (plus an
optional `target`), so `migrations` is top-level.

### Considered alternatives

- **Harden the table parser (leading border, backticks, box-drawing, ANSI).** Rejected: it keeps the
  gate coupled to a human-facing surface the CLI reshapes every release, so the next UX change breaks
  it again. The JSON contract exists precisely so automation need not parse the table.
- **Query `supabase_migrations.schema_migrations` directly over the DB connection.** The most
  version-independent option and a reasonable future move, but it needs a SQL client: the repo has no
  raw `pg`/`postgres` dependency (only `@supabase/*`), so it would mean adding a dependency or relying
  on the runner image's implicit `psql` — more surface for a gate that the pinned JSON contract already
  secures. Recorded as the fallback if the CLI drops/!changes the JSON contract.
- **Pin the CLI but keep parsing the table.** Rejected as insufficient: pinning stops silent drift,
  but the parser would still be verified against a rendering, and an intentional pin bump would break
  it with no machine contract to lean on. Pinning complements the JSON parse; it does not replace it.
- **Rename the migrations to `<timestamp>_name.sql`.** Rejected: large, risky churn to applied
  migration history for no gain — the CLI already lists the numeric `001`-style versions fine; the
  problem was the table rendering, not the version format.

## Consequences

- The shadow-apply gate reads a stable machine contract, so a future cosmetic change to `migration
  list`'s table no longer blocks production deploys. The production deploy path is unblocked.
- CI is deterministic: one pinned CLI version everywhere, so neither the boot nor the migration-list
  output can drift between runs or between jobs.
- The parser + verdict logic is **proven** by `test/shadow-apply.test.mjs`, including a regression
  fixture: the old Glamour table has no `migrations` array, so it parses to zero and the F2 guard fails
  loud (the exact failure this ADR fixes), and malformed JSON fails safe rather than throwing.
- **Honest limit (skeptical-audit).** The tests prove the parser against the documented v3.2.0 JSON
  shape; they do not prove the live pinned CLI emits exactly that (fixtures stand in for the CLI). That
  live path is `not-assessed` until the first real deploy on the pinned CLI, where it becomes
  `observed`. If a future CLI changes or drops the JSON contract, the F2 guard fails the deploy safely
  (never a vacuous pass), which is the signal to bump-and-reverify or move to the direct-DB fallback.

## Evidence ledger

| Claim | State | Source | Limitation |
|---|---|---|---|
| `migration list --output-format json` emits `{migrations:[{local,remote,time}],…}` | documented | supabase/cli v3.2.0 source: `commands/migration/list/{list.handler.ts,list.format.ts}`, `shared/output/output.layer.ts` | read from source at the pinned tag, not run live |
| The parser reads that JSON into local/remote sets | proven | `test/shadow-apply.test.mjs` → "reads the JSON contract", "empty remote cell = not-applied" | fixture stands in for the CLI |
| The old table now fails loud, not vacuously | proven | same test → "finds NO migrations in the old Glamour table" + "F2: no vacuous pass" | — |
| Parsed versions must match on-disk migrations by value (no mismatched vacuous pass) | proven | same test → "differ from the on-disk migrations by VALUE (judge-arch L1)" | — |
| Malformed output fails safe (no throw) | proven | same test → "returns empty on malformed JSON (fails safe)" | — |
| Every `setup-cli` pins one version (no floating CLI) | proven | `.github/workflows/*.yml` all pin `version: 3.2.0` | greps workflow text |
| The gate passes end-to-end on the real pinned CLI | not-assessed → observed | the next production deploy run | cannot be proven before that run |
