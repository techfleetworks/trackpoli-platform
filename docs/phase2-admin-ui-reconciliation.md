# Reconciliation: the fixtures-first admin party UI vs. the Phase 2 Record Framework

**Status:** analysis (not a decision). The data-model decision is already made in
[ADR-0051](adr/0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md) (accepted 2026-12-07):
Phase 2 lands **Model A, the Record Framework**. This document maps the admin party/source UI shipped in
Epic 1.5 ([ADR-0038](adr/0038-admin-party-directory-and-add-edit-fixtures-backed-seam.md),
[ADR-0052](adr/0052-admin-leadership-sources-corrections-on-the-fixtures-backed-draft-seam.md)) onto that
framework and the Phase 2 Build Plan (§8.2–§8.4), and lists every change the UI needs when persistence
lands. A few items need a small decision of their own; they are flagged **[DECIDE]** and collected at the
end.

**Last updated:** 2026-12-16. Sources are cited inline; the evidence ledger is at the foot.

---

## 1. The shape of the gap, in one paragraph

What shipped in Epic 1.5 is the **UI shell** for Parties and Sources on a deliberately **deferred-persistence
seam**: a fixtures-backed, framework-free draft model (`adminPartyTypes.ts`) read through typed service
functions, with the write path a validated **no-op** (`savePartyDraft`, `saveLeadership`, `saveSources`).
Phase 2 is exactly the **persistence + editorial-workflow engine** those seams were waiting for: a base
`records` table + per-type `parties`/`sources`, first-class `citations`, a six-status review lifecycle with
ticks/flags/checklist/`published_snapshots`, optimistic locking, and all writes through `security definer`
database functions. So the reconciliation is **not a drop-in rewire**. Three things change in kind, not
degree: (a) the data model gains a record-identity layer and first-class citations; (b) the UI gains an
entire **review workflow** it does not yet have; and (c) **narrative prose moves to Sanity**. The field data
itself maps cleanly and is the easy part.

Where the UI already built things the right way (one validation contract, logic in the service not the
components, explicit null/placeholder states, an append-only correction trail), those are assets that carry
forward; they are noted as such below.

---

## 2. Current state vs. Phase 2 target

| Concern | Shipped now (fixtures-first) | Phase 2 target (Record Framework) |
| --- | --- | --- |
| Identity | `AdminParty.id` + `AdminParty.slug`; route segment is `slug` | `records.id` (PK, shared) + `parties.record_id`; route segment is `[id]` |
| Persistence | validated no-op seams (`savePartyDraft`/`saveLeadership`/`saveSources`) | `security definer` DB functions (`create_party`, `save_record`, …); browser never calls Supabase |
| Concurrency | none (seam returns `{ok, slug}`) | optimistic locking: every save sends the read `version`; `version_conflict` path |
| Review workflow | **absent** (no record status; a lightweight "Corrections queue" over source status) | six statuses (`draft→awaiting_review→needs_correction/rejected→verified→published`), ticks, flags, checklist |
| Publication | **absent** | `published_snapshots` (the public projection), publish/unpublish/discard |
| Sources | embedded `SourceRecord[]` on the party, with an append-only `correctionHistory` | a first-class `sources` **record type** + a `citations` table (FK on both sides) + `party_manifestos` |
| Prose | stored as fields (`statedPosition`, …) | **Sanity** via a `_ref` seam keyed by `record_id` (`decisions.md`; ADR-0051 fix #2) |
| History / audit | per-source `correctionHistory` (append-only, ADR-0052) | `record_history` (field + state) + audit events; append-only triggers |
| Errors | `{ok:false, fieldErrors, formError}` | fixed error-code set mapped to sentences (§8.4) |
| Record-list rendering | hand-rolled semantic `<table>` (`AdminPartyTable.tsx`) | **AG Grid Community** — infinite row model, 50-row server paging (P2-07, §8.4) |

---

## 3. Field-by-field: `AdminParty` → the `parties` record (§8.2)

The plan's `parties` table is **facts only**. Columns: `record_id, name, abbreviation, logo_url,
founding_date, registration_number, registration_status, level, registered_address, contact_email`
(Phase 2 plan §Data model). Mapping each `AdminParty` field:

| `AdminParty` field | Phase 2 home | Notes |
| --- | --- | --- |
| `id` | `records.id` | the shared PK; `parties.record_id` = this |
| `slug` | — **[DECIDE]** | plan routes by `[id]`; the public profile routes by `slug` (`/app/parties/[slug]`). Keep `slug` as a `parties` column + unique index, or route admin by `id`? |
| `fullName` | `parties.name` (or a `registered_name`) | plan has one `name`; UI has `fullName` + `commonName` + `abbreviation`. **[DECIDE]** keep both display names as columns, or fold `commonName` into Sanity/presentation |
| `commonName` | `parties.name` / **[DECIDE]** | see above |
| `abbreviation` | `parties.abbreviation` | clean |
| `ballotSymbol` | `parties` (add `ballot_symbol`) | fact; add column |
| `logoUrl` | `parties.logo_url` | clean |
| `alternativeNames` | `parties` (add; `text[]` or a child table) | fact |
| `foundingDate` | `parties.founding_date` | clean (verbatim string → date/`text`) |
| `registrationStatus` | `parties.registration_status` | **value-set mismatch — see §5** |
| `registrationName` | `parties` (add) or drop | fact if kept |
| `registrationNumber` | `parties.registration_number` | clean; part of the duplicate-block rule (name+reg no.) |
| `registeredSince` | `parties` (add `registered_since`) | fact |
| `levelOfOperation` | `parties.level` | **value-set mismatch — see §5** |
| `currentRole` | `parties` (add) or derive | fact-ish ("Ruling party"); **[DECIDE]** fact column vs derived |
| `statePresence` | `parties` (add; `text[]` / child) | fact |
| `statedPosition` | **Sanity** (prose) | ideology/position narrative → `_ref` seam |
| `statedPriorities` | **Sanity** (prose) or `issues` taxonomy (Phase 3) | party self-described; narrative |
| `issues` | **Sanity** / Phase 3 `ISSUES` taxonomy | ADR-0051 roadmap item |
| `officers` | **[DECIDE]** `parties` child table vs Phase 3 `OFFICE_TERMS` | Phase 2 plan's `parties` has no officers; Epic 1.5 UI edits them. Needs a `party_officers` table in Phase 2, or defer leadership editing to Phase 3 |
| `organs` | `parties` child table (add `party_organs`) | fact; ordered |
| `stateChapterCount`, `lgaWardChapters` | `parties` (add) | fact strings |
| `membershipFigures` | `parties` (add) | fact string |
| `federalSeats`, `stateGovernors` | `parties` (add) or Phase 3 electoral tables | **[DECIDE]** Phase 2 fact columns vs Phase 3 |
| `elections` | **[DECIDE]** child table vs Phase 3 | roadmap leans Phase 3 (`VOTES`/results); Epic 1.5 UI only lists them minimally |
| `resultsImportStatus` | derive / Phase 3 | an import-state flag; likely Phase 3 |
| `coalitions` | child table vs Phase 3 | roadmap item; Epic 1.5 UI doesn't edit these today |
| `sources` | **restructured** → `sources` record type + `citations` | see §4 |
| `lastUpdated` | `records.updated_at` | clean |
| *(no field)* | `parties.registered_address`, `parties.contact_email` | **plan has these; UI does not** — add to the form (org contact only, NFR2-D1: no personal data) |
| *(no field)* | **manifestos** (`party_manifestos`) | **UI has no manifesto editing yet** — Epic 1.5/Q-2-06 require it; add |

**Takeaway:** the identity/registration facts map almost one-to-one and are low-risk. The open work is (a)
deciding which of the richer admin fields are Phase-2 `parties` columns vs Phase-3 entities, and (b) adding
the three things the plan requires that the UI lacks: `registered_address`/`contact_email`, **manifestos**,
and the record-identity layer.

---

## 4. Sources & citations — the biggest structural change

Shipped: a `SourceRecord[]` **embedded on the party**, each with a `status`
(`official`/`needs-review`/`missing`), dates, and an append-only `correctionHistory`. Officers/elections/
coalitions reference a source by `sourceId`.

Phase 2: a source is its **own record type** (`records.type='source'` + a `sources` table with link-state:
`link_status`, `last_verified_at`, `retired_at`, `replaced_by`, …), and provenance is a **first-class
`citations` table** — `subject_kind (field|row|record), field_key, row_ref, source_id, claim, passage,
origin` — with database-enforced foreign keys on both sides.

Changes:

1. **Sources stop being embedded.** They become shared records the party *cites*. The admin UI's "sources on
   this party" list becomes a view over `citations` for that `record_id`, joined to the `sources` records.
2. **Citations gain `claim` + `passage`.** The current model links a fact to a source by id only; the plan
   requires the *claim the source supports* (required, ≤500 chars) and an optional *passage* (≤300 chars,
   plain text, escaped — NFR2-S4, Q-2-09). The citation editor (P2-08) is new UI.
3. **`correctionHistory` → `record_history` + audit events.** The append-only trail built in ADR-0052 is the
   *right instinct* and maps onto `record_history` (append-only, who/when/old/new/reason) plus the audit log.
   It is not wasted — it is the join point — but the mechanism changes from an embedded array to the shared
   history table.
4. **Source link-state + lifecycle** (retire, replace, link-check banner, used-by) is **new** (P2-06/P2-12);
   the UI's `SourcesManager` today only edits fields + verifies + corrects.
5. **`SourceStatus` (`official`/`needs-review`/`missing`) is not the record status.** It is closest to the
   plan's source **verification/link** state. Keep it as presentation derived from `sources`/citation state;
   do **not** conflate it with the six-status record lifecycle (§6).

---

## 5. Controlled-vocabulary mismatches

The UI defines central vocabularies (`adminPartyTypes.ts`); some disagree across the admin draft, the public
projection, and the plan:

| Vocabulary | Admin draft (`adminPartyTypes.ts`) | Public projection (`partyTypes.ts`) | Action |
| --- | --- | --- | --- |
| `RegistrationStatus` | `registered / suspended / deregistered` (3) | `registered / suspended` (2) | **[DECIDE]** does `deregistered` exist publicly? Align the `parties.registration_status` enum to the decided set |
| `level` | `national / regional / state / lga` (4) | `national / regional` (2) | **[DECIDE]** which levels are real for Phase 2? Align `parties.level` |
| `SourceStatus` | `official / needs-review / missing` | `inec-verified / update-pending` | reconcile admin source state ↔ public badge; the public badge should be **derived** at publish, not a second stored value |
| `ElectionStatus`, `CoalitionStatus`, `ResultsImportStatus` | present in admin | absent in public | likely Phase 3; confirm none are Phase-2 `parties` facts |

These are cheap to fix but must be settled before the `parties` DDL is written, because they become
`CHECK`/enum constraints.

---

## 6. The review workflow the UI does not have yet

This is the largest *net-new* area. The plan's editorial engine has **no counterpart in the shipped UI**:

| Plan concept (§8.2–§8.4) | Shipped UI | Gap |
| --- | --- | --- |
| Record status: `draft→awaiting_review→needs_correction/rejected→verified→published` | **none** (party registration status is a different axis) | build the status chip + status-gated actions (P2-08) |
| `/review` queue + `/review/[type]/[id]` focused review, ticks, flags | **"Corrections queue"** over *source* status | the Corrections queue is **not** the review queue; **[DECIDE]** keep it as an editorial source-attention view *and* add the real `/review`, or retire it in favour of `/review` |
| `field_ticks` ("Must tick" per Q-2-06), `field_flags` | none | new TickControl + FlagDialog (P2-08/P2-09) |
| Pre-publish checklist (blocks + warnings) | none | new ChecklistPanel (P2-10) |
| `published_snapshots`, publish/unpublish/discard, compare | none | new publishing screens (P2-10) |
| Optimistic locking (`version`, conflict prompt) | seams don't carry `version` | ConflictPrompt + version on every save |
| Fixed error-code → sentence table (§8.4) | `{fieldErrors, formError}` | adopt the code set (`version_conflict`, `invalid_transition`, …) |
| Unified **record detail** (Fields/Sources/Related/Tags/History tabs) | separate `PartyForm`, `LeadershipEditor`, `SourcesManager` pages | **[DECIDE]** fold Leadership + Sources editors into the detail pattern's tabs (P2-08), or keep them as deep-edit routes off it |

**Key reframing:** the shipped admin screens are, in Phase-2 terms, pieces of the **Fields** and **Sources**
tabs of the unified record-detail pattern (P2-08) for the `party` type, plus the `party`-type specifics
(P2-11). The Leadership editor and Sources & verification manager are most naturally the **Sources tab** +
a leadership section of **Fields**, not standalone routes.

---

## 7. Prose → Sanity

Per `decisions.md` (Supabase owns facts, Sanity owns prose) and ADR-0051 fix #2, these admin fields are
**narrative** and move to Sanity via a `_ref` keyed by `record_id`, resolved into the published projection at
publish:

- `statedPosition` (ideology/position narrative), `statedPriorities`, `issues` — party self-described prose.
- Manifesto **narrative** (the manifesto *source* is a fact in `party_manifestos`; its prose is Sanity).
- Any source **summary** (the plan's source has no summary column; prose belongs in Sanity).

In the editor these become **Sanity-backed fields**, not Supabase columns. The "party self-described"
labelling the UI already applies carries over unchanged.

---

## 8. Routing

| Shipped route | Plan route (§8.4) | Note |
| --- | --- | --- |
| `/parties`, `/parties/new`, `/parties/[slug]/edit` | `/parties`, `/parties/new`, `/parties/[id]?tab=fields` | segment `slug`→`[id]` **[DECIDE]**; `edit` folds into the tabbed detail |
| `/parties/[slug]/leadership`, `/parties/[slug]/sources` | tabs of `/parties/[id]` (Sources tab, Fields) | fold into the detail pattern |
| `/parties/corrections` | `/review` (+ keep as source-attention view?) | **[DECIDE]** (see §6) |
| — | `/sources`, `/sources/[id]`, `/review`, `/recently-deleted` | new in Phase 2 |

---

## 9. Concrete change list (when persistence lands)

Grouped by area; **S/M/L** is relative effort.

**Data model / service seam**
- **L** Replace the three no-op seams with server actions calling the DB functions (`create_party`,
  `save_record`, `submit_for_review`, `verify_record`, `publish_record`, …); carry `version`; map the fixed
  error codes to sentences (`lib/records/errors.ts`).
- **M** Split embedded `SourceRecord[]` into `sources` records + `citations`; rewrite the sources UI as a
  citations view; add `claim`/`passage`.
- **M** Add the `parties` facts the UI lacks: `registered_address`, `contact_email`, **manifestos**.
- **S** Align the controlled-vocabulary value sets to the decided enums (§5).
- **S** Decide `slug` vs `[id]` and adjust routing + the public profile link.

**UI**
- **M** Replace the hand-rolled directory `<table>` (`AdminPartyTable.tsx`) with **AG Grid Community** (the
  infinite row model + the `/api/records/list` route handler with column/status allow-lists, P2-07) to meet
  **NFR2-P1** (a 50-row page <1s p95 over 5,000 records). A plain table does not virtualise or server-page,
  so it will not hold that target at Phase-2 scale. Never add the AG Grid Enterprise package (server-side row
  model is paid; §Risks).
- **L** Introduce the record-detail pattern (status chip, status-gated actions, 5 tabs); fold `PartyForm`,
  `LeadershipEditor`, `SourcesManager` into it.
- **L** Build the review workflow UI: `/review` queue, focused review, ticks, flags.
- **M** Build publishing: checklist, publish/unpublish/discard, compare; conflict prompt.
- **M** Build sources lifecycle UI: used-by, replace, retire, link-broken banner, `/recently-deleted`.
- **S** Move prose fields to Sanity-backed inputs.

**Carried forward unchanged (assets, not rework):** the one-validation-contract pattern (`partyFormSchema`
reuse), logic-in-the-service boundary, explicit null/placeholder states, the "party self-described"
labelling, the derive-don't-store rule for status/completeness, and the append-only *instinct* (now realised
by `record_history`).

---

## 10. Open decisions (collected)

Each **[DECIDE]** above, in priority order (the first three gate the `parties` DDL, so settle them before
P2-02):

1. **Registration-status and level value sets** (§5) — align admin/public/DDL enums.
2. **`slug` vs `[id]`** for the admin route + a `parties.slug` column for the public profile link (§3, §8).
3. **Which rich admin fields are Phase-2 `parties` columns vs Phase-3 entities** — officers, elections,
   coalitions, seats, results-import (§3). Leans: keep *organs* and basic officer facts in Phase 2 (the UI
   edits them); defer elections/coalitions/results to Phase 3 unless the Party profile needs them at launch.
4. **Corrections queue vs `/review`** (§6) — retire, or keep as a source-attention view alongside the real
   review queue.
5. **Leadership/Sources editors as detail tabs vs standalone routes** (§6, §8).
6. **`commonName`/`fullName`** — one `name` column + presentation, or both as columns (§3).
7. **Admin Party editor scope** (§11a) — does the admin *design* grow to capture the richer public-profile
   groups (current role, ideology, leadership roles, structure, electoral record, coalitions, reg number/
   reg-since), or do they stay AI-populate/import-only? *(Owner unsure as of 2026-12-16 — open.)*
8. **Registration status as a stored party field** (§11b.1) — add a distinct INEC registration-status field
   (separate from the workflow status), or derive it from the INEC source import? *(Owner unsure as of
   2026-12-16 — open.)* Distinct from item 1, which is the value-set question.

Items 1–2 and 6 each merit a one-line ADR when decided; 3–5 and 7–8 are UI-architecture/scope calls that can
ride P2-08's design.

---

## 11. Design-level check: the Figma admin screens vs the Figma user-facing screens

§1–§10 reconcile the *shipped code* against the Phase 2 plan. This section is a different cut: the **Phase 3
Figma designs** for the admin Parties screens against the **Figma designs for the citizen app** built so far.
It matters because the admin editor is where a human produces what the public profile renders — so any public
field with no admin input cannot be populated by hand.

Frames observed (Figma file `IuroXSMAJAc3Eis66839gh`, read 2026-12-16): admin `Records list · Parties`
(`943:86796`) and `Party detail · published`/`editing` (`943:92436` / `943:92506`); public `Party Directory`
(`1960:3876`) and `Party Profile · Statements & Compare` (`1960:5138`).

### 11a. Field-coverage gap (public profile → admin editor)

The admin **Party detail** editor exposes exactly eight editable facts — **Name, Abbreviation, Founded,
Coverage, Headquarters, Website, Description, Primary source** — plus Politicians / Sources / History tabs and
the workflow Status panel. The public **Party Profile** renders considerably more. Each public field vs its
admin input:

| Public profile field (Figma, observed) | Admin editor input? |
| --- | --- |
| Name, Abbreviation, Founded, Website, Headquarters | present |
| **Symbol** ("Broom", "Umbrella" — on every public card) | **none** (admin has abbreviation only) |
| **Current role** (Governing / Main opposition / Opposition) | **none** (cf. `currentRole` in §3, which the code model has) |
| **Registration number** (INEC reg. no.) | **none** in the Figma editor (only a primary-source URL) |
| **Registered since** (date) | **none** in the Figma editor |
| **Registration status** (Registered / Suspended) | **none** as a field — see §11b(1) |
| **Level of operation** (National / Regional) + **State presence** | partial — admin folds both into one "Coverage" field |
| **Ideology / stated position + stated core priorities** (self-described) | **none** (prose → Sanity per §7) |
| **Leadership** (Chairman / Secretary / Publicity Sec — name, in-office-since, per-officer verified date) | partial — admin has a *Politicians* (members) tab, not role-designated leadership with office dates |
| **Party structure** (NEC / NWC / state-chapter count / LGA chapters) | **none** in the Figma editor |
| **Membership figures** | **none** in the Figma editor |
| **Electoral record** (federal seats, state governors, per-election results) | **none** in the Figma editor |
| **Coalitions & alliances** (active + historical) | **none** in the Figma editor |
| **Statements** (per-party press-release list) | **none** — no Statements record type in admin nav |

The public comps signal the intended fill path — "Awaiting import", "Seat totals pending INEC results import",
"[Name — to be verified]" — i.e. AI-populate / CSV import rather than hand entry. But as drawn, the admin
Party editor cannot produce most of a published public profile.

> Note the **code model is richer than the Figma admin editor**: `adminPartyTypes.ts` already carries
> `currentRole`, `officers`, `organs`, `federalSeats`, `coalitions`, `statedPosition`, etc. (§3). So this gap
> is specifically between the **Phase 3 admin *design*** and what the public design needs — not a code gap.
> **[DECIDE]** whether the admin editor design grows to cover these, or they stay import-only. *(Owner
> unsure as of 2026-12-16 — left open.)*

### 11b. Vocabulary mismatches at the design level

These reinforce §5 and add one new one:

1. **"Status" names two different axes.** The admin screens' Status = the *editorial workflow*
   (Draft → Awaiting review → Needs correction → Verified → Published → Rejected). The public Status =
   the *INEC registration state* ("Registered · active" / Suspended), also the directory's Registered/Suspended
   filter. The public registration chip has **no admin data field behind it** in the Figma editor. **[DECIDE]**
   add a distinct INEC registration-status field to the party record, or derive it from the INEC source import.
   *(Owner unsure as of 2026-12-16 — left open.)* This is the "is it a stored field at all" question; §5 item 1
   is the separate "which values" question.
2. **Source/verification trust uses three vocabularies** (extends §5): public directory **INEC verified /
   Update pending**; public profile sources **Official / Needs review / Missing**; admin **Verified** (per
   source) + **AI-populated**. One canonical set, with the public badge **derived at publish** (as §5 already
   says), not a third stored value.
3. **Level vs Coverage granularity** (extends §5): the public app splits geography into **Level of operation**
   (National/Regional) *and* **State presence** (which states); the admin folds both into one free-ish
   **Coverage** field ("National", "Lagos State", "Lagos, Ogun +2", "LGAs: Ikeja +1"). Reconcile to the
   decided `parties.level` enum + a `state_presence` representation.

### 11c. What aligns (no action)

The admin↔public **workflow seam is consistent**: the public profile's **"Suggest a correction"** feeds the
admin **Needs correction / Review** queue, and the public app reads a published projection only — the same
draft-vs-published model as ADR-0051 and §6. Back-office-only data (workflow status, waiting-on, draft
changes, conflicts, AI-populated flags, last-updated-by) is correctly absent from the public screens.

---

## 12. Evidence ledger

- **"The shipped admin UI is a no-op write seam over fixtures."** `observed` — `src/services/parties/
  savePartyDraft.ts`, `saveLeadership.ts`, `saveSources.ts` validate and return without persisting;
  `admin-parties.fixtures.ts` is the read source. Limitation: reflects this branch
  (`feat/public-party-directory`).
- **"Phase 2 lands Model A (Record Framework), prose to Sanity."** `documented` — ADR-0051 (Accepted
  2026-12-07), Decision Outcome #1–#4 and fix #2. Limitation: the SQL is **not yet in** `supabase/
  migrations/` (ADR-0051 Consequences; `observed`: migrations hold `001`–`012` + Phase-1 `013`+ renumber
  pending).
- **"`parties` is facts-only with the listed columns; citations are first-class with FK both sides."**
  `documented` — Phase 2 Build Plan §Data model + §8.2 + §8.3. Limitation: the Build Plan is an external
  document; the as-built SQL has not been run in this repo (ADR-0051 honest limits).
- **"Vocabulary value sets diverge (registration 3 vs 2, level 4 vs 2)."** `observed` —
  `adminPartyTypes.ts` lines 16–32 vs `partyTypes.ts` `RegistrationStatus`/`PartyLevel`. Limitation: the
  plan's `parties.registration_status`/`level` enum values are not spelled out in §8.2, so the target set is
  itself a **[DECIDE]**.
- **"The admin UI has no record-level review workflow."** `observed` — no record-status field in
  `adminPartyTypes.ts`; the Corrections queue (`correctionsQueue.ts`) derives from `SourceStatus`, not a
  record status. Limitation: absence-of-code claim, scoped to `src/services/parties` + `src/features/
  parties/admin`.
- **"The directory is a plain `<table>`, not AG Grid; Phase 2 mandates AG Grid Community for NFR2-P1."**
  `observed` / `documented` — `src/features/parties/admin/AdminPartyTable.tsx` renders a semantic `<table>`
  (no virtualisation/paging); Phase 2 Build Plan P2-07 + §8.4 require AG Grid Community (infinite row model,
  50-row paging) and NFR2-P1 sets the <1s p95 / 5,000-row target. Limitation: NFR2-P1 is unmeasured; the
  plain table may suffice at small data but is not built for Phase-2 scale.
- **"Supabase owns facts, Sanity owns prose."** `documented` — `decisions.md` §"Data ownership".
- **"The Figma admin Party editor exposes only eight editable facts; the public profile renders ~8–10 more
  field groups with no admin input."** `observed` — Figma file `IuroXSMAJAc3Eis66839gh`, frames `943:92506`
  (admin editing) vs `1960:5138` (public profile), read 2026-12-16. Limitation: read the canonical admin
  list/detail/edit frames and the mobile public comps, not all ~35 admin party sub-states nor any desktop
  public comp; a design snapshot, not the as-built UI.
- **"'Status' is two axes: admin = editorial workflow, public = INEC registration state."** `observed` —
  admin `943:86796`/`943:92436` Status column/panel (Draft…Published) vs public `1960:5138` "Registered ·
  active" and `1960:3876` Registered/Suspended filter. Limitation: design-level observation.
- **"Source-trust vocabulary differs three ways across admin and public designs."** `observed` — public
  directory `1960:3876` (INEC verified / Update pending), public profile `1960:5138` (Official / Needs review /
  Missing), admin `943:92436` (Verified / AI-populated). Limitation: design-level observation.

*Scope: this is a planning analysis, not a migration. Nothing here changes code. The data-model authority is
ADR-0051; where this doc and ADR-0051 or the Build Plan differ, they win and this doc is the item to fix.*
