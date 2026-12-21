# TP2 Phase 2 — status and the one blocker

_Snapshot: 2026-12-21. Verified against `origin` (migrations stop at `012`; no ref adds a `records` table)._

## 1. Ticket status + what's completed locally

| Ticket | Surface built? | Consistency with contract | Completed locally (this session) |
|---|---|---|---|
| **TP2-01** records/lifecycle SQL | ⬜ No | — (nothing built to check) | — |
| **TP2-02** Parties list + errors.ts + create | ◐ Partial | ✅ AG Grid choice matches Q-C-05 (Community only) | **AG Grid Community decision + tested Enterprise-import guard** — ADR-0075, `feat/tp2-02-ag-grid-guard` (`d204e7f`) |
| **TP2-03** edit / locking / history | ⬜ No | ✅ optimistic-locking contract (`recordVersion`) exists on the g6 stack; TP2-03 UI not built | — |
| **TP2-04** Sources | ⬜ No | — | — |
| **TP2-05** citations / manifestos | ⬜ No | — (`limits.ts` 300-char not landed) | Q-2-09 passage-length question prepared (feeds this ticket) |
| **TP2-06** tags / migration 017 | ⬜ No | — (blocked) | Investigated → confirmed **blocked** (`set_record_tags` needs 013–015) |
| **TP2-07** submit / review | ⬜ No | ✅ verify≠publish and no self-verify guard hold on the g6 review seam; TP2-07 UI not built | — |
| **TP2-08** publish + checklist | ⬜ No | — | — |
| **TP2-09** change published | ⬜ No | — | — |
| **TP2-10** delete / restore / purge | ⬜ No | — | — |
| **TP2-11** source health / link-check | ◐ Partial | ✅ `safeFetch` matches NFR2-S3 SSRF rules (judge-arch PASS) | **SSRF-safe fetch policy + 42-case matrix** — ADR-0074, `feat/tp2-11-safe-fetch` (`ecbd012`) |
| **TP2-12** harden / observe | ◐ Partial (prep) | ✅ k6 thresholds match documented NFR2 budgets (judge-arch PASS) | **Gated k6 load script + E2E2-01…08 scaffolds + Q-2-09/Q-2-03 sign-off prep** — ADR-0076, `feat/tp2-12-prep-evidence-harness` (`b68f789`), docs here (`8bd9abb`) |

**Legend:** ⬜ not built · ◐ partially built (independent slice done; the rest blocked) · ✅ consistent, with evidence · — nothing built to check.

## 2. Which blocked tickets need what from the missing SQL

| Ticket | Needs from migrations 013–017 | Also blocked on |
|---|---|---|
| **TP2-01** records/lifecycle | *Is* 013–015 — the base `records`/`record_history` tables, status enum, version column, `is_active_admin()` | — (this is the blocker itself) |
| **TP2-03** edit / locking / history | the version column + conflict-error code for optimistic locking; `record_history` for the audit trail | — |
| **TP2-04** Sources | the `sources` table + FK from citations into records | — |
| **TP2-07** submit / review | the status enum transitions (draft→submitted→verified) + verify≠publish + no-self-verify guards | — |
| **TP2-08** publish / checklist | the publish transition + the Must-tick checklist state that gates it | — |
| **TP2-09** change published | the published-state safety rules + re-verification transition | — |
| **TP2-10** delete / restore / purge | soft-delete columns, the 31-day purge job, restore transition | a scheduled-job runner (secondary) |

## 3. The blocker, in plain English

**What's blocking almost everything:** The entire Phase 2 record framework sits on one piece of
database setup — SQL migrations numbered **013 through 017** — that **is not in this repository and is
not on the remote (`origin`)**. The remote's migrations stop at `012`. Those missing files create the
core `records` and `record_history` tables, the status lifecycle (draft → submitted → verified →
published), the version number that powers edit-conflict detection, the standard error codes, the
"is this an active admin?" check, and the tags function. Nearly every TP2 ticket (01, 03, 04, 07, 08,
09, 10, and the tags half of 06) builds *on top of* that base. Until the base tables exist, there is
nothing to attach the screens, rules, and APIs to — so the work is blocked, not slow.

The three tickets that *did* move this session (TP2-02 AG Grid guard, TP2-11 safe-fetch, TP2-12 test
harness) are precisely the pieces that **don't** depend on that SQL.

**Why it wasn't just rebuilt:** The real, tested version of this SQL (the one that passed "471 checks")
lives in a **separate project called `trackpoli-db-tests`**, not in this code repo. Rewriting it from
memory would risk a subtly different schema that silently diverges from the contract — so it was left
alone deliberately.

## 4. How someone else (a human or another Claude) can unblock it

It's **one action, not seven.** Get migrations `013`–`017` into this repo's `supabase/migrations/`
folder, then everything downstream opens up.

1. **Find the real SQL.** It's in the `trackpoli-db-tests` project (the source that ran the 471 checks),
   and/or on a local or unpushed branch belonging to **Giuliana** (who owns TP2-01). Check there first —
   do **not** hand-write a new schema.
2. **Copy the files in** as `supabase/migrations/013_*.sql` … `017_*.sql`, matching the existing naming.
   Roughly: `013` = `records` + `record_history` + status enum + version machinery; `014`–`015` =
   supporting tables/constraints + `is_active_admin()`; `016` = sources/citations wiring; `017` =
   `set_record_tags()`.
3. **Prove it loads.** Run the migrations against a local Supabase instance and run the
   `trackpoli-db-tests` suite — it should report its full check count passing. If the repo's
   `check:migrations` linter exists, run it too (note: it's a regex linter, **not** a sequence/FK
   validator, so the real proof is the test suite loading cleanly).
4. **Then the downstream tickets are buildable.** TP2-01 is essentially "land this SQL"; TP2-03, 04, 07,
   08, 09, 10 then only need their UI/service surface on top — most need no new SQL.

**One honest caveat:** this status is confirmed against `origin` as of 2026-12-21. If that SQL already
exists on an unpushed branch or in `trackpoli-db-tests`, the blocker clears the moment those five files
are merged into this repo — the rest of Phase 2 is not waiting on new design, only on that base schema.

_Cross-refs (on this `docs/phase-2-source-of-truth` branch): the remediation plan's §0 gate 3 records
this same blocker; this file is the plain-English standalone for handing to someone else._
