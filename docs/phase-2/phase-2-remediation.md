# Phase 2 — Readiness & Remediation (clearing the boxes)

> **What this is.** A ticket-by-ticket plan for turning every ⬜ in the Phase 2 audit into ✅ — what
> "checked" means, what can be done **now** (even while blocked), and what is **blocked and on whom**.
> Companion to [`phase-2-instructions.md`](./phase-2-instructions.md) (the contract) and
> [`phase-2-step-by-step.md`](./phase-2-step-by-step.md) (build order + the §7 audit this clears).
>
> **Where status officially lives.** The authoritative status of each ticket is the **Notion board's
> Status field** (all 12 are "Ready for Dev" today). This doc is the engineering companion: as a ticket
> lands, move it in Notion (Dev In Progress → QA → Complete 🙌) *and* tick it here.
>
> **Title alternatives** (rename freely): "Phase 2 — Getting to Done", "Phase 2 — Path to Green",
> "Phase 2 — Definition of Done tracker".

---

## 0. Two gates above all per-ticket work

1. **Sequencing decision (Giuliana).** TP2 says "nothing else in Phase 2 starts until TP2-01 is
   proven," yet a Phase 3 politician surface already exists on the `feat/g6…` stack. Before investing
   in the record framework, confirm the plan: build TP2 as the foundation under the Phase 3 work, or
   re-sequence. **Every box below assumes "yes, build TP2."** If the answer changes, this plan changes.
2. **Environment blockers (team/infra).** Three external blockers gate *proof*, not *building*:
   - **No real Supabase branch** → TP2-01 can't be proven; everything downstream waits on it.
   - **No staging** → TP2-12's "on staging" criteria run on the local harness, recorded pending-staging.
   - **Write access** (`viewerPermission: READ`) → nothing can be pushed/PR'd (see access-request routes).
3. **The Record-Framework SQL is not in this repo — this gates *building*, not just proof (found
   2026-12-21, verified against `origin`).** The migrations the whole record framework stands on —
   `013_records.sql`, `014_record_lifecycle.sql`, `015_publish_delete_sources.sql`, `016_record_jobs.sql`,
   `017_tags.sql` — and every object they define (`records`, `record_history`, `tags`, `record_tags`,
   `parties`, `sources`, `citations`, the `rec_*`/`save_record`/`set_record_tags` functions, the
   `value_origin`/`history_kind` enums, `is_active_admin()`) **exist nowhere in this repository or on any
   `origin` branch.** Evidence: `git fetch --all` then (a) migrations stop at `012_session_started_at_claim.sql`
   on `origin/main`; (b) `git log --all -S "create table records"` → no commit; (c) no `migrations/01[3-7]*`
   file on any ref; (d) `origin/feat/core-schema` (`20261014120000_core_schema.sql`, 2026-10-14) is the
   **rejected Model-B ERD** (per-entity `politicians`/`bills`/`votes` tables, no `records` base table) that
   **ADR-0051 superseded** — not the Record Framework. The "471 Phase-2 checks passed on a Supabase stub"
   SQL lives only in the **external `trackpoli-db-tests`** source (see the parked `README`), never committed
   here. **Consequence:** any ticket whose work *is* that SQL, or depends on its tables/functions/enums
   (TP2-01, and the DB half of TP2-03…10, and TP2-06's `set_record_tags`), cannot be built here until that
   SQL is brought into the repo. This is TP2-01 / Giuliana's to supply; do **not** reconstruct 013–017 by
   guessing the schema — a reconstruction would diverge from the real 013 when it lands.

**The pattern for every ticket:** *build against fixtures/stubs now → prove on real Supabase/staging
when the environment lands.* The existing politician seams already follow this (fixture readers behind
a stable seam), so it's a proven approach in this repo — **but only for work that does not itself need the
missing Record-Framework SQL (gate 3).** A ticket that *is* the SQL, or needs its tables/functions, has no
stub to build against until 013–017 land, because the local harness stub provides Supabase auth primitives,
not the Phase-2 record schema.

---

## 1. The audit table being cleared (from step-by-step §7)

| Ticket | Built? | To make it ✅ (short) |
|---|---|---|
| TP2-01 records/lifecycle SQL | ⬜ | **Blocked (gate 3):** 013–015 SQL is not in the repo — obtain it from the external `trackpoli-db-tests` source / Giuliana first, then land + tests; **prove on real Supabase**; default-deny proven |
| TP2-02 Parties list + errors.ts + create | ◐ | **Done:** AG Grid Community decision + Enterprise-import guard (ADR-0075, `feat/tp2-02-ag-grid-guard`). **Left (blocked on TP2-01):** shared list; `src/lib/records/errors.ts`; `/parties` + create |
| TP2-03 edit / locking / history | ⬜ | `RecordShell` + 5 tabs; conflict prompt; History; E2E2-02 |
| TP2-04 Sources | ⬜ | `/sources` on the shared components; prove patterns on a 2nd type |
| TP2-05 citations / manifestos | ⬜ | `CitationEditor`; `limits.ts` (300); Source-problem flag |
| TP2-06 tags / migration 017 | ⬜ | **Blocked (gate 3):** `017_tags.sql` = the `set_record_tags` function, which needs 013–015's `records`/`record_history`/`tags` tables + version/error machinery (not in repo). Build after TP2-01's SQL lands; Tags + Related tabs |
| TP2-07 submit / review | ⬜ | `/review` queue + panel; tick/flag; verify-own; E2E2-01 first half |
| TP2-08 publish + checklist | ⬜ | Checklist panel; publish/unpublish; E2E2-04 + full E2E2-01 |
| TP2-09 change published | ⬜ | Compare view; discard; E2E2-03 |
| TP2-10 delete / restore / purge | ⬜ | `016` retention setting; purge Edge Function + schedule; E2E2-06 |
| TP2-11 source health / link-check | ◐ | **Done:** `safeFetch` SSRF policy + 42-case matrix (ADR-0074, `feat/tp2-11-safe-fetch`). **Left (blocked on TP2-04/05 + deploy):** Replace/retire; checker Edge Function + schedule; E2E2-05/07 |
| TP2-12 harden / observe | ⬜ | E2E2-01…08 on staging; axe; k6; sign-offs |

---

## 2. Ticket-by-ticket remediation

> For each: **DoD** = what "checked" means (condensed acceptance) · **Do now** = actionable today
> despite the blockers · **Blocked on** = what gates the ✅.

### TP2-01 — Protected record storage and event trail
- **DoD.** 013–015 + pgTAP 70/71/72 + `concurrent_save_race.sh` green on **real Supabase** (with
  001–012); no anon grant on any Phase 2 object; aal1 refused; DB types + data-map per table;
  `check:pii/retention/migrations` pass.
- **Do now (no Supabase needed).** Pull the harness files into the repo (rename to 013/014/015,
  restore the parked Phase 2 rows of `30_` + the Phase 2 seed helpers from `_phase2-3-parked/`); add
  the no-anon-grant + aal1-refusal tests; add the race script to `database.yml`; write the
  expand-and-contract rollback note; generate `database.types.ts`; add tables to `data-map.json`.
  All of this can land and run against the **local Postgres stub** today.
- **Blocked on.** A **real Supabase branch** to run 013–015 against and fix divergences (auth columns,
  extensions, grants). This is the hard gate for the whole phase.

### TP2-02 — Find and create Parties
- **DoD.** Shared `RecordList` with status tabs + 5 states; `/parties` + `/parties/new` calling
  `create_party`; `src/lib/records/errors.ts` with a tested code→sentence; 50-row page ≤1 s p95 at
  5,000 seeded.
- **Do now.** **AG Grid Community spike + ADR** (no backend — decide wrap-in-`ui` vs waiver, add the
  Enterprise-import guard). Build `RecordList`/`StatusTabs`, extend `status-tag.tsx` to six statuses,
  and the five states against a **fixture/stub list route**. **Relocate the error vocabulary** to
  `src/lib/records/errors.ts` (reuse the existing 18-code set; see "shared assets" below) and have the
  politician seams import it — one owner per fact.
- **Blocked on.** TP2-01 landed (real `create_party` + RLS read) for the live path and the 5,000-row
  perf proof; TP1-07 shell (already done).

### TP2-03 — Edit a record safely and see its history
- **DoD.** `RecordShell` (5 tabs) + `FieldForm` + `ConflictPrompt` + `HistoryTab` + `ReasonDialog`;
  E2E2-02 passes; stale save no-ops; save/detail ≤1 s.
- **Do now.** Build all five components against fixtures; the conflict logic already has its one owner
  (`recordVersion.ts`) — wire the UI to it. Two-session conflict test can run against a stub
  `saveRecord`.
- **Blocked on.** TP2-02; real `save_record` for the live E2E + perf numbers.

### TP2-04 — Record and browse Sources
- **DoD.** `/sources` + `/sources/[id]` on the shared components with only field/column defs
  differing; 5,000-Source load target.
- **Do now.** Write `source-fields.ts` + `source-columns.ts`; stand up the Source screens on the
  shared components (fixtures). This is also the **proof the shared components aren't Party-specific** —
  do it to validate TP2-02/03's abstraction early.
- **Blocked on.** TP2-03; real `create_source`/`save_record`.

### TP2-05 — Cite sources for claims and manifestos
- **DoD.** `CitationEditor` (source picker, claim ≤500, passage ≤300 plain/escaped), manifesto list,
  "Source problem" flag; markup-in-passage shown as text.
- **Do now.** Build `CitationEditor`/`CitationChip`/`SourcesTab`/`ManifestoList` against fixtures;
  add `src/lib/records/limits.ts` (the single `300` constant, noted Q-2-09); escaping + the
  markup-as-text test need no backend.
- **Blocked on.** TP2-04; real citation/manifesto functions.

### TP2-06 — Organise with tags and see related records
- **DoD.** `017_tags.sql` + `set_record_tags` (version/history/permissions); Tags + Related tabs;
  pgTAP refusals.
- **Do now.** *Nothing buildable yet* — correction (2026-12-21): this ticket was previously called "one
  of the most-unblocked." It is **not**. `017_tags.sql` is only the `set_record_tags` function; it needs
  013–015's `records`/`record_history`/`tags`/`record_tags` tables, the version-check-and-bump helper, the
  error-code raising convention, and `is_active_admin()`. The "local stub" provides Supabase **auth**
  primitives, **not** the record schema, so there is nothing to run the function or its pgTAP against. See
  gate 3 (§0). Do **not** reconstruct the schema to unblock it — that is TP2-01 / Giuliana's design.
- **Blocked on.** **Gate 3** (013–015 SQL in the repo) for the function + pgTAP; TP2-03 for the shell
  tabs; real DB for the live wiring.

### TP2-07 — Submit for review and review a record
- **DoD.** `/review` queue + `/review/[type]/[id]`; tick/flag; Verify/Needs-correction/Reject;
  author-can-verify-own; E2E2-01 first half; one history row + one audit event per transition.
- **Do now.** The review seam exists for politicians (`reviewWorkspace.ts`, already contract-aligned
  — verify≠publish, no self-verify guard). Build the Parties/Sources review queue + panel + tick
  control + flag dialog against fixtures, reusing that seam's shape.
- **Blocked on.** TP2-05; real transition functions for the DB-query assertions.

### TP2-08 — Publish and unpublish with the pre-publish checklist
- **DoD.** Checklist panel (opens on click), publish/unpublish; blocks un-bypassable; E2E2-04 + full
  E2E2-01; one live snapshot, previous closed, one ack+audit per warning; publish ≤2 s.
- **Do now.** `PublishWorkspace`/`derivePublishChecklist` exist for politicians — port the checklist
  panel + publish/unpublish dialogs to the record framework. Checklist rendering/gating is pure and
  testable now.
- **Blocked on.** TP2-07; real `publish_checklist`/`publish_record` for snapshots + timings.

### TP2-09 — Change a published record safely
- **DoD.** Compare view (changed fields only), discard, "Changes awaiting review" tag; E2E2-03; never
  >1 live snapshot.
- **Do now.** Build `ChangesCompare` + discard dialog against a fixture "live snapshot vs working"
  pair; the computed-tag logic is pure.
- **Blocked on.** TP2-08; real snapshots/`discard_changes`.

### TP2-10 — Delete, restore and Recently deleted
- **DoD.** `016` retention setting read by the 3 functions; purge Edge Function + **daily schedule
  (pg_cron vs workflow → ADR)** + heartbeat; `/recently-deleted`; E2E2-06; failed purge logged;
  missed run >36 h raises a ticket.
- **Do now.** Write `016` (expand-only) + the "default 30 unchanged / changed value takes effect"
  tests on the **stub**; write `purge-deleted-records/index.ts` + the ADR for the scheduling
  mechanism; build `/recently-deleted` on the shared list (fixtures).
- **Blocked on.** TP2-02/04; a real scheduler (Supabase cron / workflow) to prove the daily run +
  heartbeat.

### TP2-11 — Keep sources healthy: replace, retire and link checks
- **DoD.** Replace/retire dialogs + used-by table + link-broken banner; `safeFetch` + `check-source-
  links` + daily schedule; E2E2-05/07; full SSRF test matrix passes (incl. deployed).
- **Do now.** **`safeFetch.ts` + its full Vitest SSRF matrix** (blocked ranges, redirect-to-blocked,
  >3 redirects, http-refused, 10 s timeout, no cookies) is **fully buildable and testable now** — no
  backend. Build the UI dialogs/banner against fixtures.
- **Blocked on.** TP2-04/05; a scheduler + deployed function for the live link-check proof.

### TP2-12 — Fast, accessible, observed and hardened
- **DoD.** E2E2-01…08 on staging; axe + manual keyboard/SR/200%-zoom clean; k6 meets NFR2-P1…P3;
  jobs observed; every NFR2 row green/excepted; sign-offs (Q-2-03 BDD-or-deferral; retention setting;
  **Q-2-09 Legal answer or 300-char default accepted in writing**; owner's day of real entry).
- **Do now.** Write the k6 scripts + the axe-in-Playwright pass + the E2E2 specs (gated) so they're
  ready to run the moment staging exists; **prepare the Q-2-09 Legal question** (already drafted this
  session) and the Q-2-03 BDD-or-deferral.
- **Blocked on.** **Everything** (depends on all tickets) **+ staging** for the real run.

---

## 3. Shared assets to reuse (don't rebuild)
- **Error vocabulary** — the 18-code set in `src/services/politicians/recordErrorCodes.ts` +
  `recordErrorMessages.ts` matches the TP2 contract exactly. **Move it to `src/lib/records/errors.ts`**
  during TP2-02 and have both the record framework and the politician seams import it.
- **Optimistic locking** — `recordVersion.ts` is the one owner; the record framework uses it as-is.
- **Origin enum** — `recordOrigin.ts`, **but** the `ai` vs `ai_populated` divergence is **held** (see
  step-by-step §7). Resolve against the landed `value_origin` enum / Giuliana **before** TP2-01 lands
  the enum, so code and DB agree from day one.
- **Review / publish patterns** — `reviewWorkspace.ts` + `publishWorkspace.ts` are contract-aligned
  seams to port, not re-derive.

## 4. Fastest unblocked wins (do these without Supabase/staging/write)

*Status updated 2026-12-21. Items 3–5 were wrongly listed as unblocked — they depend on the
Record-Framework SQL that gate 3 (§0) shows is not in the repo. Corrected below.*

1. ✅ **DONE — TP2-02 AG Grid Community decision + Enterprise-import guard** (ADR-0075, tested arch-gate
   rule, `feat/tp2-02-ag-grid-guard`).
2. ✅ **DONE — TP2-11 `safeFetch` + 42-case SSRF matrix** (ADR-0074, `feat/tp2-11-safe-fetch`).
3. ⛔ **BLOCKED (gate 3) — TP2-06 `017_tags.sql` + pgTAP.** `set_record_tags` needs 013–015's tables +
   machinery, which are not in the repo and are not in the auth-only local stub. Not buildable until the
   TP2-01 SQL lands.
4. ⛔ **BLOCKED (gate 3) — TP2-01 file landing.** There is no "harness 013–015" to rename in — those files
   do not exist on any branch or on `origin`; they live only in the external `trackpoli-db-tests` source.
   First action is to **bring that SQL into the repo** (Giuliana / TP2-01), not to rename or reconstruct.
5. ⛔ **BLOCKED (gate 3) — Relocate the error vocabulary to `src/lib/records/errors.ts`.** The 18-code
   vocab lives on the `feat/g6…` politician stack (`src/services/politicians/recordErrorCodes.ts`), not on
   `main`; `src/lib/records/` does not exist on `main`. Needs the g6 stack merged (or the record-framework
   base) first. *(Mild: could be done as a forward-looking stub, but that risks diverging from the g6 source.)*
6. ▶ **AVAILABLE — TP2-12 prep**: k6 scripts, E2E2 spec scaffolding (gated/skipped without a backend), and
   the Q-2-09 Legal question (how much source-passage text may be stored — a DM/raise-it item). The only
   remaining item that needs neither the missing SQL nor a live environment.

**Bottom line:** of the six, only the two already shipped were truly unblocked; everything else waits on
the Record-Framework SQL (gate 3) reaching the repo, except TP2-12 prep. The single highest-leverage unblock
for Phase 2 is getting 013–017 from `trackpoli-db-tests` into the repo — a TP2-01 / Giuliana action.

## 5. Changelog
- **2026-12-18** — Created. Per-ticket DoD / Do-now / Blocked-on for TP2-01…12; two gates; shared
  assets; fastest unblocked wins.
- **2026-12-21** — Shipped TP2-02 (AG Grid guard, ADR-0075) and TP2-11 (`safeFetch`, ADR-0074); marked
  both ◐ in §1. Added **gate 3** (§0): the Record-Framework SQL (013–017, `records`/`tags`/
  `set_record_tags`/enums) is not in the repo or on `origin` — verified via `git fetch --all`; it lives
  only in the external `trackpoli-db-tests` source, and `origin/feat/core-schema` is the ADR-0051-rejected
  Model-B ERD, not the Record Framework. Corrected §4 and §2 TP2-06: items 3–5 are **blocked on gate 3**,
  not unblocked wins; the real unblock is bringing 013–017 into the repo (TP2-01 / Giuliana).
