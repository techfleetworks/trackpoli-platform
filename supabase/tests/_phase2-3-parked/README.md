# Parked Phase 3 test material (do NOT wire into CI yet)

TrackPoli ships one phase at a time (see the build plan and `decisions.md`: "don't build for a
future you don't have"). The database-test harness in `trackpoli-db-tests` was written against the
**complete** schema (migrations 001–020). Ticket **TP1‑01** landed **Phase 1** (migrations 001–012,
tests `10…60`); the **Phase 2 record framework** then landed on branch `feat/records-engine-013-015`
(migrations `013_records` / `014_record_lifecycle` / `015_publish_delete_sources`, with ADR-0077's
`verified_at` axis). What remains here is **Phase 3 only**.

## Already landed (Phase 2 — branch `feat/records-engine-013-015`)

Moved out of this folder when the record framework landed, so they are no longer parked:

| Was parked | Now lives in |
| --- | --- |
| `database/70_records_access.test.sql.txt` | `../database/70_records_access.test.sql` (active) |
| `database/71_party_lifecycle.test.sql.txt` | `../database/71_party_lifecycle.test.sql` (active; +1 assertion for `verified_at`, ADR-0077) |
| `database/72_sources_delete_links.test.sql.txt` | `../database/72_sources_delete_links.test.sql` (active) |
| `race/concurrent_save_race.sh` | `../race/concurrent_save_race.sh` |
| `seed-helpers.phase2-3.sql.txt` | restored in full at the end of `../../seed.sql` (incl. the Phase 3 `zz_*` helpers) |
| the **Phase 2** rows of `30_grants.phase2-3-additions.sql.txt` | the two `set_eq` lists in `../database/30_functions_and_grants.test.sql` |

## Still parked (Phase 3 — lands when migrations 018–022 are ported)

| Parked file | Restore when | Goes back into |
| --- | --- | --- |
| `30_grants.phase2-3-additions.sql.txt` (Phase 3 rows only) | Phase 3 tables/functions (018–022) land | the two `set_eq` lists in `../database/30_functions_and_grants.test.sql` |
| `database/80_politicians_activity.test.sql.txt` (162 checks) | 018–022 land | `../database/` (rename `.test.sql.txt` → `.test.sql`) |
| `database/81_phase3_grants.test.sql.txt` (67 checks) | 018–022 land | `../database/` |
| `race/concurrent_seal_race.sh` | 018–022 land | `../race/` |

Files here use a `.sql.txt` extension on purpose, so `supabase test db` / `pg_prove` never run them.
Nothing in this folder is active. See ADR `docs/adr/0004-*` for the parking decision.

> The suites are the **source of truth for the Phase 2/3 schema contract** (1043 pgTAP checks total
> across all phases; the three Phase 2 suites above are 472 of them — the harness's 471 plus one
> `verified_at` assertion added to `71` for ADR-0077 — the two Phase 3 suites 229). They
> pass on plain PostgreSQL 16 with a Supabase stub; they have **not** yet run on real Supabase.

### How to activate the Phase 3 material (when 018–022 land)

Port the Phase 3 migrations first — the harness numbers them from an `010` baseline, so each needs a
**`+2` rename** (`016_politician_type` → `018`, … `020_known_devices` → `022`, plus the manual `019b`
audit-index script → `manual/021b`). The full file-by-file plan lives at the root of the
`trackpoli-db-tests` harness (external project, not in this repo), in **`PHASE-2-3-LANDING-MAP.md`**. <!-- link-check:ignore -->

Then: (1) un-park the Phase 3 grant rows into `../database/30_functions_and_grants.test.sql`; (2) rename
`80`/`81` to `.test.sql` and move them into `../database/`; (3) `80_politicians_activity` clears the
audit/error logs at start and needs an owner that can set `session_replication_role` (run as
`supabase_admin` if the `postgres` role cannot); (4) re-run `supabase test db` on the real stack.
