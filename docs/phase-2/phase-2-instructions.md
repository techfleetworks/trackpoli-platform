# Phase 2 — Instructions & Ticket Source of Truth

> **What this is.** The authoritative, in-repo copy of every Phase 2 development ticket
> (TP2-01 … TP2-12), plus the shared rules they all depend on. It is the single reference
> the Phase 2 build works against, so no one has to re-open Notion per task.
>
> **Source.** Tech Fleet TrackPoli *Development Board and Backlog* (Notion), data source
> `Development Board and Backlog`, fetched **2026-12-18**. All 12 TP2 tickets had status
> **Ready for Dev** and contributor **Giuliana Wladessa Manca** at fetch time.
> Notion board: https://www.notion.so/43a9f2d2d1a681eb8e22d137658b5271
>
> **Companion.** [`phase-2-step-by-step.md`](./phase-2-step-by-step.md) — the ordered build
> sequence, dependency graph, current repo state, and the alignment check against work already
> in the tree. Read that before starting any ticket.
>
> **Evidence note.** Ticket text below is transcribed from Notion (`documented`). Claims about
> repo state are `observed` from the working tree on 2026-12-18 and live in the step-by-step doc,
> not here. If a ticket names a file, function, or decision, confirm it still matches the repo
> before relying on it — the tickets predate some ADR reconciliations (ADR-0051, ADR-0066).

---

## 0. Phase 2 in one paragraph

Phase 2 builds the **record framework**: one shared set of record tables and database
functions, the admin screens that drive them, and two scheduled jobs — proven first on
**Parties** and **Sources**. Politicians, bills and other types come in later phases and reuse
this framework. Phase 2 adds **no new hosting or services**; the Phase 1 stack, session
handling, security headers, and the rule that *the browser never calls Supabase directly* all
stay. Default-deny comes first (TP2-01): nothing public, nothing anon, all writes through
database functions with optimistic locking and append-only history.

---

## 1. Shared rules (apply to every ticket)

These are repeated verbatim inside individual tickets in Notion "on purpose." They are stated
once here; each ticket section below lists only what is specific to it.

### 1.1 Architecture rules
1. **One base table for every record** (ADR-0051). `records` holds the shared columns (id, type,
   status, version, soft-delete fields, created/updated by). Each type has its own table keyed by
   the same id (`parties`, `sources`; later politicians, bills). Citations, history, tags and
   links point at `records.id`.
2. **Status changes only through database functions** (Q-2-11, Q-C-06). Application roles have no
   update right on status, version or delete fields. Each transition is one function that checks
   the caller (active, aal2, current terms), checks current status, applies the change, writes
   history and writes one audit event — in one transaction.
3. **Any active admin can do everything** (Q-2-02). Administrators and Administrator Managers have
   the same content rights. No verifier≠author check, no "self-verified" marker. History records
   who did each step.
4. **Live version vs working version** (ADR-0051). The type table holds the working copy.
   Publishing copies it into `published_snapshots`. Editing a published record changes only the
   working copy, sets status to Awaiting review, shows "Changes awaiting review"; the live snapshot
   stays until the next publish. "Discard changes" copies the live snapshot back.
5. **Optimistic locking** (Q-C-07). Every record has a version; a save sends the version it read;
   a stale save returns `version_conflict` and overwrites nothing. Proven by a concurrency test.
6. **Two kinds of history.** `record_history` records every field change (actor, time, reason,
   origin). The audit log receives only state/source changes. Plain draft edits → field history
   only.
7. **Soft delete.** Deleting sets `deleted_at`/`deleted_by`; policies hide deleted rows; a daily
   job purges after the retention period (30 days, a setting; Q-2-04).
8. **Citations are first-class** (Q-2-01). A citation links a field/row/record to a Source with the
   exact claim and a short passage. Publishing is blocked when a field that needs a source has none.
9. **Origin on every value** (ADR-0051). Each value/link records `admin`, `ai_populated` or
   `imported`. Only `admin` is used until Phases 6–7.
10. **Link checks are server-side and limited** (TP2-11 safe-fetch).

### 1.2 Access & security rules
1. Anonymous / deactivated / invited users read **nothing** from any Phase 2 table, view or
   function. **No Phase 2 object is granted to anon** (Q-C-01). Tested, not assumed.
2. An active admin at **aal2** with current terms reads every non-deleted row. Deleted rows only
   through `recently_deleted()`.
3. Nobody writes tables directly. Functions check role/status/aal2/terms themselves (they run
   elevated); each is `set search_path = ''`.
4. A published record can't be deleted. A source cited by a published record can't be deleted,
   only retired or replaced.
5. `published_snapshots` is the only data a future public site may read, through a read-only path
   designed later (Q-2-12). Phase 2 creates no such view.
6. Field history and snapshots are never edited or deleted. Corrections are new rows.
7. Stored links accept only http/https. Citation passages are plain text, ≤300 chars (Q-2-09
   default), always escaped when shown.
8. Party and Source data holds **organisation contact details only** — no private personal data,
   no personal social accounts (NFR2-D1).

### 1.3 Statuses & transitions (all six ship — Q-2-05)
`draft, awaiting_review, needs_correction, rejected, verified, published`. Task states, flags and
tags are **not** statuses. Every content/status change adds exactly 1 to `records.version`; ticks
and flags do not change the version.

| From | To | Function | Rule |
|---|---|---|---|
| (new) | draft | `create_party`, `create_source` | Required fields present; constraints pass |
| draft, needs_correction | awaiting_review | `submit_for_review` | Party: name. Source: name + original link |
| awaiting_review | verified | `verify_record` | Any active admin (incl. author); all Must-ticks ticked; all flags resolved |
| awaiting_review | needs_correction | `request_correction` | Note required |
| awaiting_review | rejected | `reject_record` | Reason required |
| rejected | draft | any edit | Can be edited & resubmitted |
| verified | published | `publish_record` | No block; every warning acknowledged; new live snapshot written |
| verified, published | awaiting_review | any edit | Live snapshot (if any) stays public |
| published | verified | `unpublish_record` | Reason required; snapshot closed; "Previously published" |
| any except published | deleted (soft) | `delete_record` | Blocked while published or cited/linked |
| deleted | previous status | `restore_record` | Within retention period |

### 1.4 Functions (contracts)
Called by the Next.js server with the signed-in admin's own session (`auth.uid()` = actor).
"Version" = the version the screen last read. Every function also fails `not_authorised` for a
non-active / non-aal2 / terms-not-accepted caller, and `not_found` for a missing/deleted record.
Service functions are called only by scheduled jobs with the service key. `rec_*` helpers are not
callable by the application.

| Function | Inputs | Returns | Other refusals | Audit event |
|---|---|---|---|---|
| `create_party`, `create_source` | fields JSON | new id | check-constraint failure | record.created |
| `save_record` | id, version, changes JSON, reason? | new version | version_conflict, unknown_field, source_retired | none (plain edit); record.reopened if moved back |
| `submit_for_review` | id, version | new version | invalid_transition, required_fields_missing | record.submitted |
| `tick_field` | id, version, field, on/off | version (unchanged) | not_a_must_tick_field | none (history row) |
| `unticked_fields` | id | field keys | — | — |
| `raise_flag`, `resolve_flag` | id, field, note; flag id, resolution | flag id; — | reason_required | none (history row) |
| `verify_record` | id, version | new version | invalid_transition, must_tick_incomplete, open_flags | record.verified |
| `request_correction` | id, version, note | new version | invalid_transition, reason_required | record.correction_requested |
| `reject_record` | id, version, reason | new version | invalid_transition, reason_required | record.rejected |
| `add_citation`, `remove_citation` | id, version, kind, field, row, source, claim, passage; citation id, version | citation id; — | source_retired, not_found | none (history row) |
| `add_manifesto`, `remove_manifesto` | party id, version, source id, year | row id; — | manifesto_source_required | none (history row) |
| `publish_checklist` | id | list of {code, level, message, field} | — | — |
| `publish_record` | id, version, acknowledged codes | new version | publish_blocked (detail=list), warning_not_acknowledged (detail=code), invalid_transition | record.published; one record.warning_acknowledged per warning |
| `unpublish_record` | id, version, reason | new version | invalid_transition, reason_required | record.unpublished |
| `discard_changes` | id, version | new version | invalid_transition | record.changes_discarded |
| `delete_record` | id, version | — | record_is_published, record_is_cited | record.deleted |
| `restore_record` | id | — | not_found, restore_window_passed | record.restored |
| `recently_deleted` | — | id, type, name, deleted_at, deleted_by, days_left | — | — |
| `source_used_by` | source id | record id, type, name, via | — | — |
| `source_replace` | old, new, reason | records updated | same_source, source_retired, reason_required | source.replaced |
| `source_retire` | source id, reason | — | source_retired, reason_required | source.retired |
| `purge_deleted_records` (service) | — | number purged | — | record.purged |
| `link_check_due` (service) | limit | source id, original link | — | — |
| `record_link_result` (service) | source id, HTTP status, ok | new link status | not_found | none (history row when it turns broken) |
| `set_record_tags` (migration 017) | id, version, tag names | version | not_found | none (history row, kind tag) |

Reading a list/detail page needs **no** function: server components read tables under RLS. The
BFF never builds SQL from request text; filters/sorting use a fixed allow-list per list.

### 1.5 Error vocabulary (code → sentence, English UK)
Owned by **`src/lib/records/errors.ts`**. The browser never sees a raw database message.
`unknown_field` and `not_a_must_tick_field` mean a screen bug: use the last row's sentence and
write to the operational log.

| Code | Sentence |
|---|---|
| `version_conflict` | Someone else changed this record. Review their changes before saving. *(opens the conflict prompt)* |
| `invalid_transition` | This record can't move to that status from where it is now. Refresh to see its current status. |
| `required_fields_missing` | Fill in the required fields before sending this for review. |
| `must_tick_incomplete` | Tick every "Must tick" field before verifying. |
| `open_flags` | Resolve every flagged conflict before verifying. |
| `reason_required` | A reason is required. |
| `publish_blocked` | Publishing is blocked. See the checklist. |
| `warning_not_acknowledged` | Confirm each warning before publishing. |
| `record_is_published` | A published record can't be deleted. Unpublish it first. |
| `record_is_cited` | Other records still use this. Replace or retire it instead. |
| `source_retired` | This source is retired and can't be used. |
| `manifesto_source_required` | A manifesto must be a source of type Manifesto. |
| `restore_window_passed` | This record was deleted more than 30 days ago and can't be restored. *(number from the setting)* |
| `same_source` | Pick a different source to replace this one. |
| `not_authorised`, `not_found`, anything else | You can't do that. If you think this is wrong, refresh and try again. *(unexpected cases also go to the operational log)* |

### 1.6 Pre-publish checklist (TP2-08 owns the full panel)
A **block** stops publishing; a **warning** can be acknowledged (stored + logged, once per record
version). Duplicate/age/one-source rules confirmed in Q-2-08.

| Check | Result |
|---|---|
| Record is not Verified | Block |
| A "Must tick" item is not ticked | Block |
| Party: founding date / registration number / registration status filled but no field citation (Q-2-01) | Block |
| Party has no source at all; a cited source is retired | Block |
| Required fields missing or invalid (link, date) | Block |
| Exact duplicate: same name + registration number (Party); same original link (Source) | Block |
| An unresolved conflict between sources | Block |
| A citation or manifesto points to a deleted record | Block |
| A claim rests on only one source | Warning |
| A source is over 5 years old, or its link is broken | Warning |
| Optional fields empty | Warning |
| Near-match duplicate (same name) | Warning |
| Publishing replaces a live version | Warning (lists changed fields) |
| Other records link to this one | Warning |

### 1.7 Events written in Phase 2
`record.created, record.submitted, record.verified, record.correction_requested, record.rejected,
record.published, record.unpublished, record.deleted, record.restored, record.changes_discarded,
record.warning_acknowledged, source.replaced, source.retired, record.reopened, record.purged`.
Each uses the record type as subject type and record id as subject id; all fit the existing
action-name check. No Activity viewer until Phase 3 (Q-1-12); Phase 2 events checked by DB query.

### 1.8 Data model (tables)
`records`, `parties`, `party_manifestos`, `sources`, `citations`, `record_history`,
`must_tick_fields` + `field_ticks`, `field_flags`, `acknowledged_warnings`, `published_snapshots`,
`tags` + `record_tags`. Enums: `record_type`, `record_status`, `value_origin`, `history_kind`,
`party_registration_status`, `party_level`, `source_type`, `link_status`, `citation_subject`,
`flag_kind`. `must_tick_fields` seeded: **Party** = name, founding_date, registration_number,
registration_status, manifestos; **Source** = name, original_url, claims (Q-2-06).
Facts only in Supabase; narrative prose (party ideology, source summary) lives in Sanity keyed by
`record_id` (ADR-0051). Party/source `passage ≤300`, `claim ≤500`.

### 1.9 Front-end conventions
- **Routes** (under `/admin`, inside the Phase 1 signed-in shell): `/parties`, `/sources`,
  `/parties/new`, `/sources/new`, `/parties/[id]`, `/sources/[id]`
  (`?tab=fields|sources|related|tags|history`), `/review`, `/review/[type]/[id]`,
  `/recently-deleted`. **No Activity route.**
- **Talking to data.** Server components read under RLS. Every change is a server action calling
  **one** function and refreshing page data; returns `{ok:true, version}` or `{ok:false, code}`.
- **Lists.** One component for every list — **AG Grid open-source (Community) edition** (Q-C-05;
  **never** Enterprise), infinite row model, 50 rows/request from a route handler accepting
  `type, status, q, sort, startRow` and rejecting anything outside the allow-list. Search on
  **name** only in Phase 2. Five states: loading skeleton, empty (create button), empty-after-filter
  (clear-filter), error (retry), stale-list notice.
- **Screen size.** Desktop/laptop; **min 1024 px**; no phone layout in Phase 2 (Q-1-19).
- **Dates.** `src/lib/formatDate.ts`, day-month-year; History and "days left" pin
  `timeZone:"UTC"` (Q-C-10); detail views show the zone.
- **Language.** English (UK) only, per-feature `messages.ts`; no sentence built by joining
  fragments (Q-C-11).
- **Accessibility.** WCAG 2.2 AA. Dialogs trap and return focus. Status is text **+** icon, never
  colour alone. Keyboard + screen reader on all screens. Ticks/flags/citation chips labelled.
- **New custom components** (announced before TP2-02): status chip (extends StatusTag), record list
  shell w/ status tabs, tick control, citation chip, checklist panel, conflict compare row, reason
  dialog, link-broken banner. Everything else Material 3 grayscale (Q-C-04). No Dashboard changes
  (Q-8-01).

### 1.10 Migrations
Phase 1 used 001–012. Phase 2 uses **013, 014, 015** (land together in TP2-01), **016** (jobs +
retention setting; TP2-10/TP2-11), **017** (tags; TP2-06). Phase 3 harness files renumber to
018–023 when Phase 3 lands (ADR-0051, +2 from harness baseline) — not in Phase 2.

| File | Content | Lands in |
|---|---|---|
| `013_records.sql` | Types, `is_active_admin()`, tables, constraints, append-only triggers, policies, grants | TP2-01 |
| `014_record_lifecycle.sql` | `rec_*` helpers; create, save, review, citation, manifesto functions | TP2-01 |
| `015_publish_delete_sources.sql` | Checklist, publish/unpublish/discard/delete/restore/purge, source + link-check functions, permissions | TP2-01 |
| `016_record_jobs.sql` | Purge + link-check schedules; retention setting | TP2-10, TP2-11 |
| `017_tags.sql` | `set_record_tags` + tests | TP2-06 |

**SQL status (as of ticket authoring):** all 471 Phase 2 checks passed on plain PostgreSQL 16 with
a Supabase stub. Nothing has run on real Supabase, real tokens, or scheduled jobs. TP2-01's first
step is to run 013–015 on a clean Supabase branch and fix whatever differs.

### 1.11 Delivery rules (every ticket's acceptance includes these)
- BDD feature file under `features/` (e.g. `features/records/`), scenarios tagged with the E2E2 id;
  regenerate `features/INDEX.md` via `npm run bdd:index`; `check:gherkin`, `check:bdd-tags`,
  `check:bdd-coverage` pass.
- Playwright `e2e/*.full-stack.spec.ts` (gated on `E2E_FULL_STACK`).
- ADR in `docs/adr/` for each real decision (next free number).
- Skill receipt in `docs/skill-receipts/log.jsonl` + architecture review in
  `docs/arch-reviews/log.jsonl`; `npm run check:blocking` passes.
- Design system: compose `src/components/ui`; no raw controls / new CSS Modules / colour literals;
  semantic tokens only; update `a11y-conformance.json`; component tests include keyboard + axe.
- One owner per fact: one Supabase client in `src/lib/supabase`; business rules in DB functions,
  not components/route handlers.
- Docs: update `data-map.json` per new table, `docs/runbook.md` for jobs, `docs/TODO.md` for
  deferrals, `docs/nfr-results.md` Phase 2 section (TP2-12).

---

## 2. The 12 tickets

> Each ticket lists only what is **ticket-specific**; shared rules are in §1. "Depends on" drives
> the build order in the step-by-step doc.

### TP2-01 — Protected record storage and event trail
*Covers plan tasks P2-01, P2-02, SQL of P2-03–P2-06. Depends on: Phase 1 done. Design: none.*

The first Phase 2 slice: land the record tables, lifecycle functions and tests in the repo, prove
them on **real Supabase**, and bring Phase 1 grants tests up to date. **Default-deny first;
nothing else in Phase 2 starts until it is proven.**

- **Goal.** Migrations 013–015 run in order on clean real local Supabase **and** a staging branch
  (with 001–012), no errors. pgTAP **70, 71, 72** and the save-race script pass in CI;
  `30_functions_and_grants` lists the new tables/views/functions. Default-deny proven for every
  table and function (anon, aal1, deactivated, invited, terms-not-accepted read/write nothing; no
  anon grant anywhere). DB types generated; one `data-map` entry per new table (NFR2-D1). Every
  event action passes the action-name check.
- **Scope highlights.** Clean Supabase branch, run 001–012 then 013–015, fix divergences (auth
  columns, extensions, grants). Land migrations, pgTAP 70/71/72, `concurrent_save_race.sh`, the
  parked Phase 2 rows of `30_` and the Phase 2 seed helpers from `supabase/tests/_phase2-3-parked/`
  (update `plan()` counts). Add the race script to `.github/workflows/database.yml`. Add a test
  that **no Phase 2 object is granted to anon** and that `publish_checklist` + every app function
  refuse aal1. Confirm the race fails if the `rec_lock` row lock is removed. Generate
  `src/lib/database.types.ts`; add tables to `data-map.json`; run `check:pii`, `check:retention`,
  `check:migrations`. Write expand-and-contract rollback for 013–015 (no data-dropping rollback).
  Confirm new events fit the Phase 1 audit log and the Phase 3 hash-chain can seal them.
- **NFRs.** S1, S2, S5, S6, D1, P3 (indexes), O2, Q1, Q2.
- **E2E.** E2E2-08 (database level).
- **Acceptance.** `supabase db reset` + `supabase test db` pass all access/lifecycle/source/grants
  tests (471 Phase 2 + Phase 1) on real Supabase; race passes; no anon access; `select` only for
  active aal2 admin w/ terms; no app role can write any new table; `check:pii`/`retention`/
  `migrations` pass.

### TP2-02 — Find and create Parties
*Covers P2-07, part of P2-03 (create + error table), part of P2-11. Depends on: TP2-01, TP1-07.*
*Design: record list, create form, status chip, list shell w/ tabs (not confirmed in Figma).*

First screen of the record framework and the pattern every later type reuses. **One shared list
component** serves Parties, Sources and Recently deleted (only a column-set file differs). First
server action and the shared error table land here.

- **Goal.** Shared list with status tabs (count each), "Changes awaiting review" filter, name
  search, sorting, the five states. A Party create form calling `create_party`.
  **`src/lib/records/errors.ts`** (the code→sentence table, §1.5) with tests — no raw message
  reaches the page. Status chip extended to six statuses (text + icon). A seeded 5,000-row list
  that stays responsive.
- **Scope highlights.** **AG Grid spike (1 day):** Community edition, infinite row model, 50/req —
  prove sorting/filter/keyboard/focus; test against `check:design-system`; decide wrap-in-`ui` vs
  recorded waiver; **end in an ADR**; add a check that Enterprise packages are never imported.
  Build `src/app/api/records/list/route.ts` (allow-lists). Build `RecordList.tsx`, `StatusTabs.tsx`,
  extend `status-tag.tsx`; per-type column file (`party-columns.ts`). Build the five states.
  Build `/parties` + `/parties/new`; field set in `src/lib/records/party-fields.ts` (copy approved
  by owner); `createParty` action → `{ok,version}` / `{ok:false,code}`. Write `errors.ts` + Vitest
  proving every code maps to its sentence. Seed 5,000 Parties; test scroll/filter speed + keyboard.
- **NFRs.** P1 (list ≤1 s p95 @ 5,000; detail ≤1 s), A1, A2, S2 (screen level).
- **E2E.** E2E2-08 (routes).
- **Acceptance.** 50-row page ≤1 s p95 @ 5,000; all five states match frames; same component
  serves another type with only a column-set diff; keyboard-reachable, visible focus, status not by
  colour alone, usable from 1024 px; every error code has a tested sentence; unexpected code logged.

### TP2-03 — Edit a record safely and see its history
*Covers part of P2-03 (save, optimistic locking), part of P2-08. Depends on: TP2-02.*
*Design: detail page + five tabs, edit, conflict prompt, History tab, reason dialog, conflict compare row (not confirmed in Figma).*

The detail pattern. **One record shell, five tabs** (Fields, Sources, Related, Tags, History)
serves every type; only the field-definition file differs. This ticket builds the shell, Fields +
History tabs, and the conflict prompt (Sources/Related/Tags filled by TP2-05/06; ticks interactive
in TP2-07 — here Fields shows tick state read-only).

- **Goal.** Detail header (name, type, status chip, version, "Last saved by" + time,
  status-allowed actions) + five tabs with the tab in the address. Fields form from one
  field-definition file; required marked; Save disabled until changed; unsaved-changes warning.
  **Conflict prompt**: reloads record, lists the other person's changed fields beside the admin's
  unsaved values, keep-theirs/use-mine per field, one new save at the just-loaded version; cancel
  keeps text. History tab from `record_history`, newest first. Reusable **reason dialog** (required
  text, char count).
- **Scope highlights.** `RecordShell.tsx` (status-dependent action buttons appear as later tickets
  land); `FieldForm.tsx` (editing a ticked field clears the tick on screen, DB does the same);
  `saveRecord` action + `ConflictPrompt.tsx` (test with two sessions); `HistoryTab.tsx` (dates UTC
  via `formatDate.ts`); `ReasonDialog.tsx`. Vitest: conflict shows both values; tick clears on
  edit; save disabled until changed.
- **NFRs.** S6, P1, **P2** (save/submit/verify/unpublish ≤1 s; publish ≤2 s), A1, A2, O2.
- **E2E.** **E2E2-02** (two admins edit same Party; conflict prompt; chosen values saved).
- **Acceptance.** E2E2-02 passes; stale save changes nothing; save ≤1 s; detail ≤1 s; edit/save/
  conflict/history work through shared components with no type-specific code in the shell; dialogs
  trap/return focus.

### TP2-04 — Record and browse Sources
*Covers part of P2-12, UI part of P2-02. Depends on: TP2-03. Design: Source list + form (not confirmed in Figma).*

Second record type — proof the list/detail patterns aren't Party-specific. Built before citations
(a citation needs a Source). A manifesto is a Source of type "Manifesto". Duplicate-link blocking
is publish-time (TP2-08), not save-time. Link status shows "unchecked" until TP2-11.

- **Goal.** `/sources` list + `/sources/new` on the same components as Parties. Source field set
  (name, original link, archived link, document title, author/org, source type, publication date,
  last verified) with validation. Source detail Fields + History via the shared shell; archived
  link shown beside original.
- **Scope highlights.** `source-fields.ts` + `source-columns.ts` (copy approved by owner). Build
  `/sources`, `/sources/new`, `/sources/[id]` on `RecordList`/`FieldForm`/`RecordShell` with no
  change to shared components except where a gap is found (record any such change). Show link status
  + retired marker in list columns. Test create/edit/conflict/history for a Source.
- **NFRs.** P1, A1, A2.
- **Acceptance.** A Source can be created/edited/saved/conflicted/history-read through the same
  components as a Party with only field+column defs differing; 5,000-Source list meets load target.

### TP2-05 — Cite sources for claims and manifestos
*Covers part of P2-08 (citation editor, Sources tab), part of P2-11 (manifestos). Depends on: TP2-03, TP2-04.*
*Design: citation editor + chip, Sources tab, manifesto list (not confirmed in Figma).*

Citations are first-class (Q-2-01): a source is required per record, and Party founding date /
registration number / registration status each carry their own citation (clarified 16-11-2026).
**The citation editor is the most important new component.** Passage limit 300 lives in **one
constant** (`src/lib/records/limits.ts`, noted Q-2-09).

- **Goal.** Citation editor: source picker (search by name/link; retired greyed, unselectable),
  claim (required ≤500), passage (optional ≤300, plain text), attached to field/row/record;
  create-a-Source drawer returning to the editor. Per-field source count + citation chip on Fields;
  "one source" hint. Sources tab on Parties and Sources; manifesto list on Parties (picker limited
  to Manifesto sources + election year). "Source problem" flag + filter (no citation on a Party, or
  a cited Source retired).
- **Scope highlights.** `CitationEditor.tsx`, `CitationChip.tsx`, drawer; actions for the four
  citation/manifesto functions; map `source_retired`, `manifesto_source_required`. `limits.ts`.
  `SourcesTab.tsx`, `ManifestoList.tsx`. "Source problem" as a computed value. Tests: markup in a
  passage shown as text; editing a cited value clears the tick; one-source hint appears/disappears;
  manifesto picker offers only Manifesto sources.
- **NFRs.** S4 (passages ≤300, plain, escaped), A1, A2.
- **E2E.** E2E2-01 (first part — create Party, add manifesto + a citation per Must-tick field).
- **Acceptance.** Citations/manifestos work for Parties; a Source can be cited through the same
  editor; over-limit passage refused; "Source problem" in list + detail; keyboard-operable;
  focus returns.

### TP2-06 — Organise with tags and see related records
*Covers part of P2-08 (Tags + Related tabs), migration 017. Depends on: TP2-03. Design: Tags + Related tabs.*

Tag tables + read access exist from 013, but no write function. Tag writing follows the standard
workflow-write pattern (migration 017). Tag names created on the fly, case-insensitive. "Changes
awaiting review" / "Previously published" are computed, not stored. Related tab is read-only.

- **Goal.** `set_record_tags(id, version, names)` with version check, history row, permissions.
  Tags tab (add/remove; computed tags shown, not editable). Related tab (records that cite/link
  this one: type, name, via).
- **Scope highlights.** `017_tags.sql` (expand-only) + pgTAP (refused for unauthorised/aal1;
  refused on stale version; history row of kind tag). Add function to `30_functions_and_grants`;
  add data-map entry. `TagsTab.tsx`, `RelatedTab.tsx` (reading citations + manifestos).
- **NFRs.** S2, Q1, Q2.
- **Acceptance.** Tag writes follow the function pattern with a test per refusal; Related tab
  matches used-by data.

### TP2-07 — Submit for review and review a record
*Covers part of P2-03 (submit/verify/correction/reject/tick/flags), P2-09. Depends on: TP2-03, TP2-05.*
*Design: review queue, focused review, Verify/Needs-correction/Reject dialogs, tick control.*

Review is the quality gate. Any active admin may verify, **including the author** (Q-2-02) — no
second-admin rule, no self-verified marker. Nothing is assigned to one person (Q-2-03). A tick
counts only while the value is unchanged (hash). Editing a Verified/Published record → Awaiting
review; editing a Rejected record → Draft.

- **Goal.** Submit for review (Draft, Needs correction). `/review` queue across both types (name,
  type, who submitted + when, open ticks; nav count). `/review/[type]/[id]`: record read-only
  beside its sources, a tick control per Must-tick ("ticked on [date] by [name]"), raise/resolve a
  flag with a written resolution (may say "Not found"), three actions: Verify (enabled only with
  all ticks + no open flag), Needs correction (note), Reject (reason). Banner on edited
  Verified/Published records returned to Awaiting review.
- **Scope highlights.** Actions for the eight functions; map required_fields_missing,
  must_tick_incomplete, open_flags, invalid_transition, reason_required. `ReviewQueue`,
  `ReviewPanel.tsx`, `TickControl.tsx`, `FlagDialog.tsx`; reuse `ReasonDialog`. Queue count in nav.
  DB-query test: every transition writes exactly one history row + one audit event. Test the author
  can verify their own; an edit after verification clears the tick + returns to Awaiting review.
- **NFRs.** S2, P2, A1, A2.
- **E2E.** E2E2-01 (first half: create → cite → tick → submit → verify own; History shows each step
  w/ same actor).
- **Acceptance.** Awaiting review → Verified only with all ticks + no open flag; Needs
  correction/Reject refuse empty note; queue lists both types; author can verify own; verify ≤1 s.

### TP2-08 — Publish and unpublish with the pre-publish checklist
*Covers part of P2-04 (checklist, publish, unpublish), part of P2-10. Depends on: TP2-07.*
*Design: checklist panel, unpublish dialog.*

The checklist is the **only** guard between Verified and live — and the safeguard that replaces a
second reviewer (Q-2-02 risk). A block can't be bypassed; a warning is acknowledged once per record
version. Publishing writes a live snapshot; nothing readable by anon (Q-C-01).

- **Goal.** Publish button on Verified records that opens the checklist **when clicked, not on
  load**. Blocks first (reason + link to the fix); warnings second (checkbox each); Publish enabled
  only with no blocks + every warning ticked. Unpublish dialog (reason; explains return to
  Verified); live-version indicator + "Previously published" tag. Acknowledged warnings in
  `acknowledged_warnings`, History, and audit log.
- **Scope highlights.** `ChecklistPanel.tsx`, `PublishDialog.tsx`, `UnpublishDialog.tsx`; call
  `publish_checklist` on open; send ticked codes with `publish_record`. Map publish_blocked,
  warning_not_acknowledged, record_is_published. DB-query: publish writes one new live snapshot,
  closes previous, stores one ack row + one audit event per warning; never >1 live snapshot per
  record. Test nothing created/granted here is readable by anon.
- **NFRs.** S2, P2 (publish ≤2 s; unpublish ≤1 s), A1, A2.
- **E2E.** E2E2-01 (rest), **E2E2-04** (publish with unticked Must-tick: Publish disabled, checklist
  names it).
- **Acceptance.** Blocks can't be bypassed from screen or direct call; unpublish needs a reason;
  publish ≤2 s, unpublish ≤1 s; E2E2-04 passes + full E2E2-01 lifecycle for a Party.

### TP2-09 — Change a published record safely
*Covers rest of P2-04 (discard changes) + P2-10 (compare view). Depends on: TP2-08. Design: compare view.*

Editing a published record changes only the working copy, sets Awaiting review, leaves the live
snapshot public until the next publish (rule 4). "Changes awaiting review" is a computed tag.
Re-publishing goes through the same review + checklist with a "replaces the live version" warning
listing changed fields.

- **Goal.** Computed "Changes awaiting review" tag on list (filter) + detail. Compare view showing
  only changed fields (old live vs working). "Discard changes" (confirmation names how many fields
  change). Publish dialog shows changed fields for a record that already has a live version.
- **Scope highlights.** `ChangesCompare.tsx` from live snapshot + current record; discard
  confirmation + action; wire tag + filter into list + detail. Test an edit leaves live snapshot
  untouched; discard restores fields, manifestos, citations.
- **NFRs.** S2, A1, A2.
- **E2E.** **E2E2-03** (edit published Party; "Changes awaiting review"; live unchanged; discard
  restores).
- **Acceptance.** E2E2-03 passes; compare shows only changed fields; never >1 live snapshot;
  discard restores live values.

### TP2-10 — Delete, restore and Recently deleted
*Covers P2-05, P2-13, migration 016 (purge + retention). Depends on: TP2-02, TP2-04. Design: Recently deleted.*

Soft delete (rule 7). A published record must be unpublished first; a cited/linked record can't be
deleted. 30-day retention is a **setting** read by `restore_record`, `recently_deleted`,
`purge_deleted_records` (they hard-code 30 in 013–015). The purge job is the only deletion path
(NFR2-S5). Phase 2 sets a precedent for scheduled jobs before Q-7-03 is decided.

- **Goal.** Delete action + confirmation on detail; refusal sentences for record_is_published /
  record_is_cited. `/recently-deleted` (name, type, deleted by/on, days left, Restore per row).
  Retention moved to a setting (default 30) read by the three functions. Purge Edge Function + daily
  schedule, with heartbeat + failures to the operational log.
- **Scope highlights.** Retention setting + update the three functions in **016** (expand-only;
  tests prove default 30 == prior behaviour, and a changed value takes effect).
  `supabase/functions/purge-deleted-records/index.ts` (service key) scheduled daily via the
  mechanism **chosen here** (pg_cron or scheduled workflow — **record in an ADR**; can also schedule
  Phase 1's `purge_operational_events`); heartbeat. `/recently-deleted` on the shared list; delete +
  restore actions; map restore_window_passed (number from setting). Tests: delete refused when
  published/cited; restore returns previous status; restore refused after period; purge removes only
  past-period records + their history/snapshots; a failed purge appears in the operational log.
- **NFRs.** D2 (30-day retention, a setting), S5, O1 (heartbeat; missed run >36 h raises a ticket),
  Q2.
- **E2E.** **E2E2-06** (delete, find in Recently deleted w/ days left, restore; 31-day-old record
  not restorable + purged).
- **Acceptance.** E2E2-06 passes; retention setting read by every function; purge test passes + a
  failed purge shows in the operational log; heartbeat written; missed run >36 h raises a ticket.
  *Needs confirming: a setting changed by migration/runbook with no screen is enough in Phase 2.*

### TP2-11 — Keep sources healthy: replace, retire and link checks
*Covers P2-06, rest of P2-12, migration 016 (link-check schedule). Depends on: TP2-04, TP2-05.*
*Design: Source detail w/ used-by, replace + retire dialogs, link-broken banner.*

A cited-by-published Source can't be deleted, only retired or replaced (rule 4). Replacing
re-points citations + manifestos, writes history on every citing record, sends edited published
records back to Awaiting review, retires the old Source. Link checker runs daily; a link is broken
after **two failed checks in a row** (Q-2-10); a broken link is a **warning, not a block**. The
checker fetches admin-typed URLs, so **safe-fetch is a security requirement**.

- **Goal.** Source detail used-by table (record, type, via), Replace (pick new source, reason,
  "N records will change" before confirm), Retire (reason). Retired marker wherever used (citation
  chip, Related tab, checklist block). Link-broken banner on detail + list. `check-source-links`
  Edge Function with `safeFetch`, scheduled daily, 100 sources/run, heartbeat + failure counts.
- **Scope highlights.** `UsedByTable.tsx`, `ReplaceDialog.tsx`, `RetireDialog.tsx`,
  `LinkBrokenBanner.tsx`; map same_source, source_retired, reason_required.
  `supabase/functions/check-source-links/index.ts` + `safeFetch.ts` to the safe-fetch rules; call
  `link_check_due(100)` then `record_link_result`. Add daily schedule to **016** (expand-only).
  **Vitest on safeFetch:** blocked ranges (10.x, 172.16–31.x, 192.168.x, 127.x, 169.254.x, ::1,
  fc00::/7, fe80::/10) refused; redirect to a blocked address refused; >3 redirects refused; http
  refused; response after 10 s abandoned; no cookies sent. Test replace/retire; two failures in a
  row set broken; a success clears it; changing the link resets the counter.
- **Safe-fetch rules.** https only; resolve host first and refuse private/loopback/link-local, then
  connect to the resolved address; ≤3 redirects, each re-checked; 10 s limit; HEAD first, read no
  body; no cookies/tokens; fixed user agent.
- **NFRs.** S3 (safe-fetch), O1, Q1, Q2.
- **E2E.** **E2E2-05** (delete cited Source refused; replace; Party back to Awaiting review; old
  source retired), **E2E2-07** (link fails twice → banner; later success removes it).
- **Acceptance.** E2E2-05 + E2E2-07 pass; safe-fetch tests pass (also against the deployed
  function); replacing writes history on every citing record; two failures set broken; heartbeat
  written; failures per run counted; missed run >36 h raises a ticket.

### TP2-12 — Fast, accessible, observed and hardened
*Covers P2-14. Depends on: all tickets.*

The closing wave proves the phase as a whole and records evidence rather than rebuilding it. Closes
the items that can't be automated: the sentence list read by a non-developer, a full lifecycle run
by someone who didn't build it, one full day of real entry by the project owner.

- **Goal.** E2E2-01…E2E2-08 pass on staging. Axe + manual keyboard/screen-reader pass, no serious
  violations on any Phase 2 screen; dialogs trap/return focus; 200% zoom works. Load test meets
  NFR2-P1…P3. Jobs observed: heartbeat, missed-run alert, link-check failure counts proven in
  staging. Every NFR2 row pass or an approved exception.
- **Scope highlights.** Run E2E2-01…08 on staging (incl. unauthorised callers in E2E2-08 against
  every screen/route). Axe in Playwright + manual keyboard/SR/200%-zoom pass. **k6 load test** on
  seeded data (5,000 Parties, 5,000 Sources, 20,000 citations; capacity to 50,000 citations +
  500,000 history rows); record p95 for list/detail/save/submit/verify/unpublish/publish. Re-run
  safe-fetch against the deployed function; prove heartbeat alert + operational-event trace for a
  failing function and a refused transition. Confirm in network calls nothing writes a Phase 2
  table / calls a Phase 2 function directly; no anon access. Confirm data map per new table; walk
  NFR2 into `docs/nfr-results.md`. **Hand-run:** sentence list read by a non-developer; one full
  lifecycle by someone who didn't build it; confirm Phase 3 audit viewer can read every event
  action. **Sign-off items:** a BDD scenario for Q-2-03 or a dated deferral; retention setting in
  place; **Q-2-09 answered by Legal OR the 300-char default accepted in writing by a named
  person**; owner's one day of real entry logged. Update the Open Questions Log + correct the
  plan's migration file names/numbers.
- **NFRs.** Verifies **every** NFR2 row.
- **E2E.** **All** (E2E2-01…E2E2-08).
- **Acceptance.** Every NFR2 row green or a written accepted exception; E2E2-01…08 pass in CI + on
  staging.
- **Staging note.** Staging is not provisioned yet; "on staging" criteria run on the local
  full-stack harness until it is, recorded pending-staging in `docs/nfr-results.md` (as Phase 1 did).

---

## 3. Open questions that still gate Phase 2

| Q | Status | Effect |
|---|---|---|
| **Q-2-09** passage length (counsel) | **Open** | Build on the 300-char default in `limits.ts`. Go-live (TP2-12) needs Legal's answer **or** the default accepted in writing by a named person. Legal's answer changes a number, not the design. |
| Q-2-03 deactivated admin | Closed; BDD may revisit | TP2-07 (nothing assigned); TP2-12 needs a BDD scenario or a dated deferral |
| Q-2-12 public read path | New (proposed) | Not built; TP2-01 + TP2-08 test no anon access |
| Q-7-03 / Q-8-04 job runner, weekly link check | Open | Precedent set in TP2-10 / TP2-11; may be revised later |
| Q-1-21 domain = trackpoli.com | Decided (11-11-2026) | Doesn't block building; staging still needs accounts provisioned |

Every other Phase 2 question is **closed** (see each ticket's "Decisions this ticket relies on").

---

## 4. How to keep this in sync
- The tickets are owned in Notion by Giuliana. If a ticket changes there, re-fetch and update the
  matching §2 block here; note the date.
- This doc records the **contract**; the step-by-step doc records **progress and alignment**. When
  a ticket is delivered, tick it in the step-by-step doc, not here.
