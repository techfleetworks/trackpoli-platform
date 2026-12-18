# Phase 2 — Step-by-Step Build Plan & Alignment Check

> **What this is.** The ordered way to execute Phase 2 (TP2-01 … TP2-12), the dependency graph, the
> current repo state per ticket, and an honest alignment check against work already in the tree.
> Contract reference: [`phase-2-instructions.md`](./phase-2-instructions.md).
>
> **Status key.** ✅ done & verified · 🟡 partial · ⬜ not started · ⚠️ off-track / needs a decision.
> Repo-state claims are `observed` from the working tree on **2026-12-18**; ticket text is
> `documented` from Notion (same date).

---

## 1. Read this first — the alignment finding

**None of the 12 TP2 tickets has been delivered in this repo.** TP2 is the **record framework on
Parties and Sources**. What the tree actually contains is a large **`politicians` admin surface —
Phase 3 scope — built ahead of the Phase 2 foundation it depends on.**

Observed on 2026-12-18:

| Expected by TP2 | In repo? |
|---|---|
| `supabase/migrations/013–017` | ⬜ migrations stop at `012` |
| `supabase/tests/database/70,71,72` + `concurrent_save_race.sh` | ⬜ db tests stop at `60`; only `last_manager_race.sh` |
| Parked Phase 2 SQL restored | ⬜ still in `supabase/tests/_phase2-3-parked/` |
| `src/lib/records/` (errors.ts, party-fields.ts, limits.ts, …) | ⬜ directory missing |
| `src/features/records/` (RecordList, RecordShell, CitationEditor, …) | ⬜ directory missing |
| AG Grid Community | ⬜ not in `package.json` |
| `/parties`, `/sources` as working record screens | ⬜ placeholder pages only |
| A built `politicians` admin feature set | ✅ **present** — ProfileEditor, PromisesEditor, PositionsEditor, TimelineEditor, ChannelsEditor, CreatePolitician, ReviewWorkspace, PublishWorkspace, BulkActionsBar, CsvImport, AiPopulate, PoliticiansList/Table/Detail (+ matching services) |

### What this means
The session work so far (ADR-0051 reconciliation, ADR-0066 "admin write-seams adopt the Phase 2
contract", the G1/G3/G5/G6 roll-outs) is **reconciliation of the Phase 3 politician seams against
the Phase 2 contract** — valuable, but **not** delivery of any TP2 ticket. It presupposes the record
framework that TP2-01 builds and that isn't in the repo yet.

### The good news
The error-code vocabulary built for the seams (`src/services/politicians/recordErrorCodes.ts` +
`src/features/politicians/recordErrorMessages.ts`) **matches the TP2 error table exactly** — all 18
codes (`version_conflict, invalid_transition, required_fields_missing, must_tick_incomplete,
open_flags, reason_required, publish_blocked, warning_not_acknowledged, record_is_published,
record_is_cited, source_retired, manifesto_source_required, restore_window_passed, same_source,
unknown_field, not_a_must_tick_field, not_authorised, not_found`). So the vocabulary is reusable — it
is in the **wrong place** (under `politicians/`, not the ticket's `src/lib/records/errors.ts`) and
wired to the **wrong records** (politicians, not Parties/Sources), but the content is right.

### Decisions this raises for Lucy / Giuliana (not for me to settle)
1. **Sequencing.** TP2 says "nothing else in Phase 2 starts until TP2-01 is proven," yet a Phase 3
   surface already exists. Is the team deliberately building Phase 3 first and treating TP2 as a
   retrofit, or should TP2-01 land before more Phase 3 work? This is Giuliana's plan call.
2. **Error vocabulary home.** When TP2-02 lands `src/lib/records/errors.ts`, do we move the existing
   vocabulary there and have the politician seams import it (one owner per fact), or keep two copies?
   Recommended: one module in `src/lib/records/`, imported by both.
3. **Whether the politician seams get thrown away or kept.** They assume the record framework's
   shape (version, origin, error codes, review/publish). If TP2 lands as specified, they should
   re-platform onto the shared `records`/`RecordShell` framework rather than stay a parallel stack.

None of this blocks writing the framework; it blocks *calling Phase 2 started*.

---

## 2. Dependency graph (build order)

```
TP2-01  Protected record storage (DB foundation)         ← everything depends on this
   │
   ├── TP2-02  Find & create Parties (shared list, errors.ts, create)   [needs TP1-07 shell]
   │      │
   │      └── TP2-03  Edit safely + history (shared detail shell, conflict)
   │             │
   │             ├── TP2-04  Record & browse Sources (2nd type on shared components)
   │             │      │
   │             │      ├── TP2-05  Cite sources + manifestos (citation editor)
   │             │      │      │
   │             │      │      └── TP2-07  Submit & review (quality gate)
   │             │      │             │
   │             │      │             └── TP2-08  Publish / unpublish + checklist
   │             │      │                    │
   │             │      │                    └── TP2-09  Change a published record (compare/discard)
   │             │      │
   │             │      └── TP2-11  Source health: replace/retire/link-check   [needs TP2-05]
   │             │
   │             └── TP2-06  Tags + Related (migration 017)
   │
   └── TP2-10  Delete / restore / Recently deleted + purge job   [needs TP2-02, TP2-04]
                                                                   │
TP2-12  Fast, accessible, observed, hardened  ← depends on ALL ──┘
```

**Critical path:** 01 → 02 → 03 → 04 → 05 → 07 → 08 → 09, then 12.
**Can run alongside once their deps are met:** 06 (after 03), 10 (after 02+04), 11 (after 04+05).

---

## 3. Execution checklist (per ticket)

Each ticket ships the full §1.11 delivery bundle (ADR + BDD + receipt + judge-arch + a11y + docs).
That is assumed below and not repeated.

### ⬜ TP2-01 — Protected record storage and event trail  *(no deps beyond Phase 1)*
1. Create a clean Supabase branch; run 001–012, then 013–015; fix divergences.
2. Land 013/014/015, pgTAP 70/71/72, `concurrent_save_race.sh`; restore the parked Phase 2 rows of
   `30_` + the Phase 2 seed helpers from `_phase2-3-parked/` (update `plan()` counts).
3. Extend `30_functions_and_grants`; add the no-anon-grant test + the aal1-refusal test.
4. Add the race script to `database.yml`; confirm it fails if the `rec_lock` row lock is removed.
5. Generate `database.types.ts`; add tables to `data-map.json`; run `check:pii/retention/migrations`.
6. Write the expand-and-contract rollback for 013–015.
7. **Gate:** `supabase db reset` + `supabase test db` green on real Supabase; no anon access.
   **Blocker:** needs a real Supabase branch (not just the stub). → *see §4.*

### ⬜ TP2-02 — Find and create Parties  *(TP2-01, TP1-07)*
1. **AG Grid spike (1 day)** → ADR (wrap-in-ui vs waiver) + Enterprise-import guard.
2. `src/app/api/records/list/route.ts` with allow-lists.
3. `RecordList.tsx`, `StatusTabs.tsx`, extend `status-tag.tsx` to six statuses; `party-columns.ts`.
4. Five list states.
5. `/parties` + `/parties/new`; `party-fields.ts` (owner-approved copy); `createParty` action.
6. **`src/lib/records/errors.ts`** + Vitest (every code → sentence). → *reuse the existing
   vocabulary; see §1 decision 2.*
7. Seed 5,000 Parties; prove ≤1 s p95 + keyboard/focus.

### ⬜ TP2-03 — Edit a record safely and see its history  *(TP2-02)*
`RecordShell.tsx` (5 tabs) · `FieldForm.tsx` · `saveRecord` action · `ConflictPrompt.tsx`
(two-session test) · `HistoryTab.tsx` (UTC dates) · `ReasonDialog.tsx`. Gate: E2E2-02; stale save
no-ops; save/detail ≤1 s.

### ⬜ TP2-04 — Record and browse Sources  *(TP2-03)*
`source-fields.ts` + `source-columns.ts` · `/sources`, `/sources/new`, `/sources/[id]` on the shared
components (record any shared-component gap). Gate: a Source round-trips through the same components
as a Party; 5,000-row load target.

### ⬜ TP2-05 — Cite sources for claims and manifestos  *(TP2-03, TP2-04)*
`CitationEditor.tsx` (**the key new component**) · `CitationChip.tsx` · create-Source drawer ·
`limits.ts` (300, Q-2-09) · `SourcesTab.tsx` · `ManifestoList.tsx` · "Source problem" computed +
filter. Gate: markup-in-passage shown as text; over-limit refused; one-source hint toggles.

### ⬜ TP2-06 — Organise with tags and see related records  *(TP2-03)*
`017_tags.sql` (expand-only) + pgTAP (unauth/aal1/stale refusals; tag history row) ·
`set_record_tags` into `30_` + data-map · `TagsTab.tsx`, `RelatedTab.tsx`. *Can run alongside 04/05.*

### ⬜ TP2-07 — Submit for review and review a record  *(TP2-03, TP2-05)*
Submit action · `/review` queue (both types, nav count) · `/review/[type]/[id]` · `ReviewPanel.tsx`,
`TickControl.tsx`, `FlagDialog.tsx` (reuse `ReasonDialog`). DB-query test: one history row + one
audit event per transition; author-verifies-own; edit-after-verify clears tick. Gate: E2E2-01 first
half; verify ≤1 s.

### ⬜ TP2-08 — Publish and unpublish with the pre-publish checklist  *(TP2-07)*
`ChecklistPanel.tsx` (opens on click, not load) · `PublishDialog.tsx` · `UnpublishDialog.tsx` ·
ack warnings → `acknowledged_warnings` + History + audit. DB-query: one live snapshot, previous
closed, one ack + audit per warning; never >1 live. Gate: E2E2-04 + full E2E2-01; publish ≤2 s.

### ⬜ TP2-09 — Change a published record safely  *(TP2-08)*
`ChangesCompare.tsx` · discard confirmation + action · "Changes awaiting review" tag + filter. Gate:
E2E2-03; compare shows only changed fields; discard restores; never >1 live snapshot.

### ⬜ TP2-10 — Delete, restore and Recently deleted  *(TP2-02, TP2-04)*
Retention setting + three functions updated in **016** (expand-only) · `purge-deleted-records` Edge
Function + **daily schedule (choose pg_cron vs workflow → ADR)** + heartbeat · `/recently-deleted` ·
delete/restore actions. Gate: E2E2-06; failed purge logged; missed run >36 h raises a ticket.
*Can run alongside 05–09.*

### ⬜ TP2-11 — Keep sources healthy  *(TP2-04, TP2-05)*
`UsedByTable.tsx`, `ReplaceDialog.tsx`, `RetireDialog.tsx`, `LinkBrokenBanner.tsx` ·
`check-source-links` + `safeFetch.ts` (full SSRF test matrix) · daily schedule in **016**. Gate:
E2E2-05 + E2E2-07; safe-fetch tests pass (incl. deployed); replace writes history on every citing
record; two failures → broken. *Can run alongside 07–10.*

### ⬜ TP2-12 — Fast, accessible, observed and hardened  *(all tickets)*
E2E2-01…08 on staging · axe + manual keyboard/SR/200% zoom · k6 load test (NFR2-P1…P3) · jobs
observed · every NFR2 row green/excepted · **sign-off:** Q-2-03 BDD-or-deferral; retention setting;
**Q-2-09 Legal answer or 300-char default accepted in writing by a named person**; owner's one day
of real entry. Gate: all NFR2 green/excepted; E2E2-01…08 pass in CI + staging.

---

## 4. Standing blockers (environment / external)

| Blocker | Effect | Owner |
|---|---|---|
| **No real Supabase branch provisioned** | TP2-01 can't be *proven* (only the stub has run). Everything downstream waits on TP2-01. | Infra / team |
| **Push access** — `BiscoffBumblebee` is pull-only on `techfleetworks/trackpoli-platform` (403 on push) | All work is local-only; nothing is pushed or PR'd. | Repo admin |
| **Staging not provisioned** | TP2-12 "on staging" criteria run on the local full-stack harness, recorded pending-staging. | Infra / team |
| **Q-2-09 (Legal)** passage length | Build proceeds on the 300-char default; **go-live (TP2-12) is blocked** until Legal answers or a named person accepts the default in writing. | Legal / project owner |

---

## 5. Suggested next action (for discussion, not yet decided)
Because TP2-01 is the foundation and nothing in the tree delivers it, the lowest-risk next step is to
**land TP2-01 against a real Supabase branch** — *if* the team agrees to put the record framework
under the existing Phase 3 work rather than continue reconciling seams against a contract that has no
implementation. That is Giuliana's sequencing call (see §1 decision 1). This doc should be updated
with her answer before TP2 execution begins.

---

## 7. Consistency audit — built work vs the TP2 contract (2026-12-18)

The built work lives on the `feat/g6…` stack (not `main`) and is the **Phase 3 politician** record
type sitting on the shared Phase 2 contract. So the only things that *can* be inconsistent with TP2
are the shared-contract modules; those were checked against every ticket.

| Ticket | Surface built? | Verdict |
|---|---|---|
| TP2-01 records/lifecycle SQL | ⬜ (main stops at `012`) | n/a — nothing to contradict; seams defer (`write-path-pending`) |
| TP2-02 Parties list + errors.ts + create | ⬜ (politicians equivalent exists) | ⚠️ error vocab **content matches exactly** but lives at `src/services/politicians/recordErrorCodes.ts` + `…/recordErrorMessages.ts`, not the ticket's `src/lib/records/errors.ts` |
| TP2-03 edit / optimistic locking / history | ⬜ (ProfileEditor exists) | ✅ `recordVersion.ts` matches: +1 per content/status change, not on ticks/flags, `version_conflict` on stale, conflict arm carries base+latest |
| TP2-04 Sources | ⬜ | n/a — unbuilt |
| TP2-05 citations / manifestos / limits.ts (300) | ⬜ | n/a — no citation editor / 300·500 constant yet (this ticket adds them) |
| TP2-06 tags / migration 017 | ⬜ | n/a — unbuilt |
| TP2-07 submit / review | ⬜ (ReviewWorkspace exists) | ✅ verify≠publish distinct; `awaiting_review→verified`; **no self-verify / verifier≠author guard** (contract forbids one) |
| TP2-08 publish + checklist | ⬜ (PublishWorkspace exists) | ✅ codes consistent. Politician checklist carries an **AI-populated "needs human review"** row not in the Parties/Sources checklist — a Phase 3 superset, not a conflict |
| TP2-09 change published safely | ⬜ | n/a — unbuilt |
| TP2-10 delete / restore / purge | ⬜ | n/a — unbuilt |
| TP2-11 source health / link-check | ⬜ | n/a — unbuilt |
| TP2-12 harden / observe | ⬜ | n/a — closing wave |
| Six-status set (cross-cutting) | ✅ | ✅ `RecordStatus` = the six statuses (order differs, values identical) |

### The one real inconsistency — origin enum naming *(held, not fixed)*
- **Code / ADR-0068:** `recordOrigin.ts` → `"admin" | "ai" | "imported"`.
- **Plan / ticket prose:** TP2-05 rule 9 + ADR-0051 say "admin, **`ai_populated`** or imported"; TP2-01
  enum `value_origin`.
- **Cannot be resolved from the repo:** the `value_origin` enum SQL is not landed (it's in the unlanded
  harness migration 013), so the DB's literal value is unknown here.
- **Decision (2026-12-18):** **held for Giuliana / the landed DB enum.** Not renamed — changing
  `ai`→`ai_populated` across ~8 files would contradict committed **ADR-0068**, and would itself be the
  bug if the DB enum is in fact `ai`. Confirm the canonical literal against the landed `value_origin`
  enum (or with Giuliana) before any change. Usages today: `recordOrigin.ts`, `profileEditor.ts`,
  `publishWorkspace.ts`, `politicians.fixtures.ts`, and their tests.

### Not inconsistencies (just unbuilt or deliberate supersets)
- Error-vocab location (`politicians/` vs `src/lib/records/errors.ts`) — resolve when TP2-02 lands the
  shared framework; see §1 decision 2.
- No citation claim/passage limits yet — TP2-05 adds `limits.ts`.
- Publish checklist's AI-populated row — Phase 3 (politician) addition, outside the Parties/Sources set.

**Net:** nothing in the built work *contradicts* the TP2 contract on the surfaces it actually touches.
The single divergence (origin naming) is held pending the DB enum / Giuliana. No code was changed.

## 8. Changelog
- **2026-12-18** — Created from the 12 Notion TP2 tickets (fetched same day) + a working-tree audit.
  Recorded the Phase 3-ahead-of-Phase 2 alignment finding and the error-vocabulary match.
- **2026-12-18** — Added §7 consistency audit (ascending TP2-01…12). One divergence found (origin enum
  `ai` vs `ai_populated`), held pending the landed DB enum / Giuliana per decision; no code changed.
- **2026-12-18** — Added companion [`phase-2-remediation.md`](./phase-2-remediation.md): per-ticket
  plan to clear each ⬜ box (DoD / do-now / blocked-on), the two gates, and the fastest unblocked wins.
