# 0078. Land the Phase-2 record framework by porting the proven harness SQL (013–015)

## Status

Accepted — 2026-12-23. Implements ADR-0051 (Model A "record framework" chosen for Phase 2) and ADR-0077
(verification as a `verified_at` timestamp). This is the first migration landing beyond Phase 1: `main`
held at migration `012`; this change adds `013`–`015`. Numbered 0078 — `main` holds through 0077.

## Context and Problem Statement

All of Phase 2 in the repo (the merged parties slice, the in-flight politicians slice) runs on in-repo
fixtures behind a "fixtures-now / Supabase-later" seam. No Phase-2 table, view, or function exists in the
database — the record-framework migrations are the single missing foundation. The proven SQL and its 1043
pgTAP checks already exist in the external `trackpoli-db-tests` harness, which numbers migrations from an
`010` Phase-1 baseline; this repo's Phase 1 runs to `012` (it added `011_lockout_threshold` and
`012_session_started_at` after the harness was written). So the harness `011`–`013` collide with this
repo's `011`/`012`. The question: how to get the proven schema into the repo without re-deriving it and
without a numbering collision.

## Decision Drivers

- **Port, do not reconstruct** (`skeptical-audit`): the harness SQL is proven; reconstructing the DDL from
  the TypeScript seam types and the pgTAP suites would under-determine `NOT NULL` / `CHECK` / FK / `ON
  DELETE` / enum sets / RLS / grants / triggers, and create a second, divergent source of truth for a
  schema already proven.
- **One owner per fact** (`enterprise-architecture-standards`, decisions.md): ADR-0077's `verified_at` must
  land as a genuine independent axis, not a mirror of `status`.
- **Safe migration** (`release-deployment-safety`): new tables and a nullable column only — no destructive
  or blocking operation; expand-only, reversible.
- **Prove it on the real stack** (`comprehensive-test-strategy`): the suites have only ever run on a
  Postgres-16 stub, never real Supabase; landing must bring the suites with the schema so CI exercises them.
- **PII classified on creation** (`compliance-data-lifecycle`): every personal-looking column in the new
  schema gets a class, basis, and retention in `data-map.json` before it merges.

## Considered Options

- **Option 1 — Reconstruct the schema in-repo from the seam contracts.** Rejected: untrustworthy (guesses
  the invariants that matter most) and forks the source of truth.
- **Option 2 — Copy the harness files verbatim at their original numbers.** Rejected: `011`/`012` collide
  with this repo's existing Phase-1 migrations.
- **Option 3 — Port the harness Phase-2 files with a uniform `+2` renumber, activate the parked suites, and
  apply ADR-0077 on top.** Chosen.

## Decision Outcome

Chosen: **Option 3**. Port harness `011_records` → `013_records`, `012_record_lifecycle` →
`014_record_lifecycle`, `013_publish_delete_sources` → `015_publish_delete_sources` (filename-only rename;
the SQL bodies reference no migration numbers). On top of the verbatim port:

1. **ADR-0077 (`verified_at`):** `013` adds `verified_at timestamptz NULL` to `records` plus a partial
   index for the "needs re-verification" filter; `014`'s `verify_record` stamps `verified_at = now()`.
   `verify_record` is the single writer of `verified_at`. The `record_status` enum keeps `'verified'`
   (workflow position) unchanged — `verified_at` is the separate "when were the facts last confirmed" axis.
2. **Deferred: clear-on-edit.** Whether a content edit that reopens a verified/published record should
   also clear `verified_at` is left to the freshness-window policy (ADR-0077's deferred follow-up): it
   ripples into `discard_changes` (which would then have to restore it) and is a policy call, not a port
   detail. Until that policy is set, `isVerified()` means `verified_at IS NOT NULL`.
3. **Tests:** the three Phase-2 pgTAP suites (`70`/`71`/`72`) move from `_phase2-3-parked/` into
   `tests/database/`; `71` gains one assertion that `verify_record` stamps `verified_at`; the Phase-2 test
   helpers are restored into `seed.sql`; the Phase-2 rows of the parked grants additions are merged into the
   two `set_eq` lists in `30_functions_and_grants.test.sql`. Phase-3 material (`018`–`022`, suites `80`/`81`)
   stays parked.
4. **PII:** `parties.registered_address` and `parties.contact_email` are declared `public` in
   `data-map.json` (organizational data of a legal person, published in the accountability directory).

## Consequences

- **Positive:** the proven schema and its checks land together; the fixtures-based UI can be rewired to the
  real DB behind its existing seam signatures (a later change); `verified_at` lands as a real second axis.
- **Negative / cost:** the suites have **not** run on real Supabase — this PR's CI is their first real run,
  and first-run fixups (roles, `auth` schema, RLS, the `session_replication_role` owner for the Phase-3
  `80` suite when it lands) are expected. **Update (first CI run):** all 9 pgTAP suites passed on real
  Supabase (831 tests, `Result: PASS`); the only `db-tests` failure was the `gen:types` drift check, since
  the new tables made `src/lib/database.types.ts` stale. It was regenerated from the CI-produced diff (no
  local Supabase CLI) and committed. Committing that generated `src/**/*.ts` file brought it under the
  `behavior-change` receipt coupling and the `source-change-needs-test` routing rule; the behaviours it
  mirrors are covered by the activated pgTAP suites `70`/`71`/`72`, so the routing rule was refined to
  recognise this repo's DB-test convention (`supabase/tests/**/*.test.sql`) rather than waived.
- **Residual / follow-up:** the freshness window for `verified_at` (consequence 2) is still owed; the
  Phase-3 migrations (`018`–`022`, politicians + audit chain + known devices) and the seam rewire remain.
  `022_known_devices` will unblock the TP1-05 idle-session cap. Builds on ADR-0051 and ADR-0077.
