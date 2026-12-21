# Parked Phase 2 / Phase 3 test material (do NOT wire into CI yet)

TrackPoli ships one phase at a time (see the build plan and `decisions.md`: "don't build for a
future you don't have"). The database-test harness in `trackpoli-db-tests` was written against the
**complete** schema (migrations 001–020). Ticket **TP1‑01** lands **Phase 1 only** (migrations
001–010, tests `10…60`).

Two pieces of the Phase 1 test files assumed Phase 2/3 objects that do not exist yet on a
Phase‑1‑only database. Rather than delete them, they are **parked here verbatim** and must be merged
back when the owning migrations land:

| Parked file | Restore when | Goes back into |
| --- | --- | --- |
| `30_grants.phase2-3-additions.sql.txt` | Phase 2 record framework (011–013) and Phase 3 tables (016–020) land | the two `set_eq` expected lists in `../database/30_functions_and_grants.test.sql` |
| `seed-helpers.phase2-3.sql.txt` | the Phase 2/3 tests (`70…81`) land | the helper section at the end of `../../seed.sql` |

Files here use a `.sql.txt` extension on purpose, so `supabase test db` / `pg_prove` never run
them. Nothing in this folder is active. See ADR `docs/adr/0004-*` for the decision.

## The full Phase 2 / 3 pgTAP suites (added 2026-12-21)

The complete, proven Phase 2 and Phase 3 test suites from the `trackpoli-db-tests` harness are now parked
here too, so whoever builds Phase 2 can run them without hunting down the external project. They are the
**source of truth for the Phase 2/3 schema contract** (1043 pgTAP checks total across all phases; 700 of
them in the five suites below). As of this writing they pass on plain PostgreSQL 16 with a Supabase stub;
they have **not** yet run on real Supabase.

`database/*.test.sql.txt` — rename to `.test.sql` and move up into `../database/` to activate:

| Parked suite | Checks | Phase | Proves |
| --- | --- | --- | --- |
| `database/70_records_access.test.sql.txt` | 269 | 2 | record tables read/write by person; who may call each function |
| `database/71_party_lifecycle.test.sql.txt` | 118 | 2 | a Party from creation to publication |
| `database/72_sources_delete_links.test.sql.txt` | 84 | 2 | Sources, duplicates, delete/restore/purge, link checker |
| `database/80_politicians_activity.test.sql.txt` | 162 | 3 | Politician rows, checklist, publish/discard/delete, access, the audit hash chain, the Activity screen, known devices |
| `database/81_phase3_grants.test.sql.txt` | 67 | 3 | who may call each new function; no direct writes to the new tables |

`race/*.sh` — two-connection race scripts (manual; `supabase test db` never runs `.sh`). Run against a
disposable local DB: `DB_URL=<local db url> ./concurrent_save_race.sh`.

| Parked race script | Phase | Proves |
| --- | --- | --- |
| `race/concurrent_save_race.sh` | 2 | two simultaneous saves at the same version: exactly one wins |
| `race/concurrent_seal_race.sh` | 3 | two sealing jobs at once: every entry sealed once, chain verifies |

### How to activate (when the Phase 2/3 migrations land)

These suites need the record-framework migrations, which are **not** in this repo yet (migrations stop at
`012`). Land them first — the harness numbers them from an `010` baseline, so each needs a **`+2` rename**
to clear this repo's `011`/`012` (`011_records` → `013_records`, … `020_known_devices` → `022`, plus the
manual `019b` audit-index script). The full file-by-file plan is **`PHASE-2-3-LANDING-MAP.md`** at the root of the `trackpoli-db-tests` harness (external project, not in this repo). <!-- link-check:ignore -->


Then, to activate the tests: (1) un-park the two snippets in the table above; (2) `80_politicians_activity`
clears the audit/error logs at start and needs an owner that can set `session_replication_role` (run as
`supabase_admin` if the `postgres` role cannot); (3) re-run `supabase test db` on the real stack — the
harness proved these on a `001–010` base, **not** this repo's `001–012` (which adds the lockout-threshold
and `session_started_at` migrations), so confirm nothing interacts.
