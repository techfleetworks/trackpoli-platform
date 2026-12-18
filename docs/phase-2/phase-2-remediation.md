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

**The pattern for every ticket:** *build against fixtures/stubs now → prove on real Supabase/staging
when the environment lands.* The existing politician seams already follow this (fixture readers behind
a stable seam), so it's a proven approach in this repo.

---

## 1. The audit table being cleared (from step-by-step §7)

| Ticket | Built? | To make it ✅ (short) |
|---|---|---|
| TP2-01 records/lifecycle SQL | ⬜ | Land 013–015 + tests in repo; **prove on real Supabase**; default-deny proven |
| TP2-02 Parties list + errors.ts + create | ⬜ | AG Grid spike+ADR; shared list; `src/lib/records/errors.ts`; `/parties` + create |
| TP2-03 edit / locking / history | ⬜ | `RecordShell` + 5 tabs; conflict prompt; History; E2E2-02 |
| TP2-04 Sources | ⬜ | `/sources` on the shared components; prove patterns on a 2nd type |
| TP2-05 citations / manifestos | ⬜ | `CitationEditor`; `limits.ts` (300); Source-problem flag |
| TP2-06 tags / migration 017 | ⬜ | `017_tags.sql` + `set_record_tags`; Tags + Related tabs |
| TP2-07 submit / review | ⬜ | `/review` queue + panel; tick/flag; verify-own; E2E2-01 first half |
| TP2-08 publish + checklist | ⬜ | Checklist panel; publish/unpublish; E2E2-04 + full E2E2-01 |
| TP2-09 change published | ⬜ | Compare view; discard; E2E2-03 |
| TP2-10 delete / restore / purge | ⬜ | `016` retention setting; purge Edge Function + schedule; E2E2-06 |
| TP2-11 source health / link-check | ⬜ | Replace/retire; `safeFetch` + checker + schedule; E2E2-05/07 |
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
- **Do now.** Write `017_tags.sql` + its pgTAP (runs on the **local stub**); build `TagsTab`/
  `RelatedTab` against fixtures. One of the **most-unblocked tickets** — SQL + tests run locally.
- **Blocked on.** TP2-03 for the shell tabs; real DB only for the live wiring.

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
1. **TP2-02 AG Grid spike + ADR** (+ Enterprise-import guard).
2. **TP2-11 `safeFetch` + full SSRF test matrix** (pure, security-critical, fully testable).
3. **TP2-06 `017_tags.sql` + pgTAP** on the local stub.
4. **TP2-01 file landing** (rename harness 013–015 in, restore parked rows, local-stub tests).
5. **Relocate the error vocabulary** to `src/lib/records/errors.ts`.
6. **TP2-12 prep**: k6 scripts, E2E2 specs, the Q-2-09 Legal question.

Each is a self-contained PR that moves a box from ⬜ toward ✅ without touching the hard blockers.

## 5. Changelog
- **2026-12-18** — Created. Per-ticket DoD / Do-now / Blocked-on for TP2-01…12; two gates; shared
  assets; fastest unblocked wins.
