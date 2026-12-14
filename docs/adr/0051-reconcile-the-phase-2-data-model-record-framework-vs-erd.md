# 0051. Reconcile the Phase 2 records data model: Record Framework vs Accountability ERD

## Status

Accepted — 2026-12-07 (agreed by the whole TrackPoli team).

Reconciles and **supersedes [ADR-0044](0044-trackpoli-database-erd.md)** (the Accountability ERD, authored by
Anika Seidlitz, previously *Proposed*). Both models were proposals written from different source documents at
different times; this ADR exists because the repo carried two incompatible blueprints for the same tables,
and Phase 2 SQL must not be written against an unsettled disagreement. The team reviewed both and accepted
Option A below.

## Context and Problem Statement

Two data models now describe the TrackPoli records domain (parties and sources in Phase 2; politicians,
bills, votes, promises, policies later), and they do not agree:

- **Model A — the "Record Framework"** (Phase 2 Build Plan §8.2). One base `records` table (type, status,
  version, soft-delete) with per-type tables (`parties`, `sources`) sharing the same id; provenance via a
  `citations` table with database-enforced foreign keys on **both** sides plus `claim` + `passage`; the full
  editorial workflow (six statuses, `field_ticks`, `field_flags`, `acknowledged_warnings`, a pre-publish
  checklist); `published_snapshots`; optimistic locking; all writes through `security definer` functions;
  append-only triggers; RLS select-only. **State:** as-built SQL with 85 pgTAP checks — but in the Phase 2
  Build Plan's migration set (`011`–`015`), **not yet landed in this repo**.
- **Model B — the "Accountability ERD"** (ADR-0044, `../database-diagram.md`). Per-entity fact tables
  (`POLITICIANS`, `PARTIES`, `OFFICE_TERMS`, `PARTY_MEMBERSHIPS`, `ISSUES`, `STANCES`, `BILLS`, `VOTES`,
  `PROMISES`, `POLICIES`, `SOURCES`); one polymorphic `SOURCE_LINKS` for provenance; publication-as-state
  with a derived projection (CQRS); valid-time history; the said/did split; prose pushed to Sanity via
  `_ref`. **State:** a proposed diagram — no SQL, no tests.

They describe the same tables two incompatible ways. The repo cannot start Phase 2 until one is chosen as the
foundation, with the reasoning on record.

## Decision Drivers

- **Provenance integrity is the product.** TrackPoli's core promise is that every fact is source-backed
  (SFR-12, SNFR-2). The deciding question is whether that guarantee lives in the **database** (cannot be
  violated) or in the **application layer** (can be violated by a bug).
- **Proven beats proposed** (`release-deployment-safety`, `verifiable-quality-gates`). One model is built and
  tested; the other is a diagram.
- **The already-closed Q-2 decisions.** The Open Questions Log closed the Phase-2 editorial model: source
  required (Q-2-01), self-approve (Q-2-02), six statuses (Q-2-05), Must-tick fields (Q-2-06), DB-function
  writes (Q-2-11), optimistic locking (Q-C-07). The chosen model must encode these, not re-open them.
- **`decisions.md` standing rules.** Supabase owns facts, Sanity owns prose (one owner per fact); the public
  reads a published, denormalized projection, never draft rows.
- **Scope discipline (YAGNI) now, extensibility later.** Build only what Phase 2 needs (party, source), while
  keeping a credible path to the Phase 3–5 entities.

## Considered Options

- **Option A — Build Phase 2 on Model A's Record Framework engine; adopt Model B as the Phase 3–5 conceptual
  map.** Land Model A's base-`records` + `citations` schema and editorial workflow (renumbered — see
  Consequences), fix its one `decisions.md` breach (prose in Supabase), and treat Model B's domain shape
  (said/did, valid-time, `ISSUES` taxonomy) as the roadmap for later phases, not the physical Phase-2 schema.
- **Option B — Build Phase 2 on Model B's per-entity ERD (ADR-0044) as drawn.** Accept that provenance
  integrity drops to the service layer + a `CHECK` (a polymorphic `SOURCE_LINKS` subject cannot carry a
  foreign key — ADR-0044 discloses this), add the `claim`/`passage` that Q-2-01/Q-2-09 require, and build the
  entire editorial workflow (statuses, ticks, flags, warnings, checklist) — which Model B omits — from
  scratch, untested.
- **Option C — A fresh synthesis schema built from scratch, combining both.** Rejected below.

## Decision Outcome

**Chosen: Option A — build Phase 2 on Model A's engine, with one fix, and mine Model B for the Phase 3–5
roadmap.** They are not really competing schemas for the same job: Model A is a finished *engine for the
edit-and-approve workflow* (narrow but proven); Model B is a *map of the whole subject area* (broad but on
paper). The answer is a synthesis, not a winner.

Concretely:

1. **For Phase 2 now, land Model A's engine.** It is the only model that is proven, database-enforced,
   workflow-complete, and aligned with the closed Q-2 decisions. Trading an 85-check tested schema for an
   untested diagram would cut against `release-deployment-safety` and `verifiable-quality-gates`.
2. **Fix Model A's one real `decisions.md` breach first.** Move `parties.ideology`, `sources.summary` and any
   manifesto narrative to Sanity via a `_ref` seam, keeping only facts in Supabase. This folds in Model B's
   best idea cheaply.
3. **Adopt Model B's domain insights as the Phase 3–5 roadmap** — the said/did split, the shared `ISSUES`
   taxonomy, and valid-time tables (`OFFICE_TERMS`, `PARTY_MEMBERSHIPS`, `STANCES`) — as the conceptual map,
   not the Phase-2 physical schema.
4. **The crux is settled: a single base `records` table.** This choice alone decides whether provenance gets
   real foreign keys. Under the base table, a citation's subject is a true foreign key on both sides
   (`record_id`, `source_id`) and the database enforces source integrity; the per-entity alternative runs
   provenance through a polymorphic `SOURCE_LINKS` the database cannot police, dropping integrity to the
   service layer + a `CHECK`. **The team chose the base table**, so the database stays the integrity owner;
   the per-entity alternative was considered and rejected for Phase 2 for exactly that reason.
5. **Drop the `current_status` mirror** wherever any Model B concept is later adopted. `PROMISES.current_status`
   / `POLICIES.current_status` store a "denormalized latest" that contradicts Model B's own Event-Sourcing
   rule and the `decisions.md` one-writer rule; derive it instead.

**Why not Option B:** it trades a tested schema for a diagram, weakens provenance from a database guarantee to
an app-layer promise, lacks `claim`/`passage`, and omits the entire Phase-2 editorial workflow — which is the
main thing Phase 2 is meant to deliver. **Why not Option C:** a from-scratch synthesis discards Model A's 85
proven checks, carries the highest cost and risk, and needlessly re-opens the closed Q-2 decisions.

### A correction to ADR-0044's `decisions.md` ruling

ADR-0044 rejects Model A's `published_snapshots` as "a second mirror of every entity (a `decisions.md`
anti-pattern)." Read directly, the anti-pattern `decisions.md` names is **cross-owner fact-mirroring** (a
`current_party` column mirroring the membership table; a fact duplicated in Sanity). A published projection is
the opposite — `decisions.md` *mandates* it ("Public pages read only a published, denormalized projection").
A snapshot table written at publish **is** a denormalized published projection. So the charge is overstated:
both models satisfy the rule and differ only in realization — a materialized snapshot (A) versus a live
derived view (B). That is an ordinary CQRS implementation trade-off, not an anti-pattern on either side. Where
`decisions.md` *does* cut cleanly is the prose split (driver #2 above), which Model A must fix.

## Patterns applied (`pattern-selector`)

Force → pattern → where the guarantee lives → the simpler option passed up.

- **Single base table + per-type tables (Record Framework).** Force: every claim type needs the same
  database-enforced provenance (SFR-12). Pattern: one `records` identity space so `citations` can carry real
  foreign keys on both sides. Guarantee: the database (FK + append-only triggers), proven by pgTAP. Simpler
  option rejected: per-entity tables with a polymorphic link — rejected because a polymorphic subject cannot
  carry a foreign key, so integrity would leave the database.
- **Published projection / CQRS.** Force: the public must never read a draft. Pattern: a published read model
  (`published_snapshots`) separate from the live working rows. Guarantee: RLS + the projection; checked by an
  RLS select-only test. Trade-off: a snapshot can lag until republish — acceptable (reads high-volume, edits
  low).
- **Optimistic locking (Unit of Work).** Force: two admins editing one record must not silently overwrite.
  Pattern: a `version` column with a `version_conflict` path. Guarantee: the write function; tested.
- **Domain Model, deferred to Phase 3–5.** Model B's said/did and valid-time concepts are the right domain
  shape for later entities, carried as a roadmap, not built speculatively now (YAGNI).

## Consequences

- **Good.** Phase 2 starts on a proven, database-enforced, workflow-complete foundation that already encodes
  the closed Q-2 decisions; provenance integrity is owned by the database; the prose split is corrected; and
  Model B's domain insight is preserved as a validated roadmap rather than discarded.
- **Migration renumbering is required.** Model A's SQL is numbered `011`–`015`, but this repo's Phase-1
  migrations already consume `011` (lockout threshold) and `012` (`session_started_at` claim). Phase-2
  migrations must renumber to **`013`+** before landing. (`observed`: `supabase/migrations/` holds `001`–`012`.)
- **Model A's SQL must be ported into this repo.** It is as-built and tested in the Phase 2 Build Plan's
  migration set, **not** in `supabase/migrations/` here; landing Phase 2 means porting it (renumbered) with
  its pgTAP, under the enterprise ceremony.
- **PII must be tagged.** The proposed accountability tables (e.g. a politician's date of birth) are not in
  `data-map.json`; the untagged-PII gate will (correctly) block those tables until the classes are added —
  the same condition ADR-0044 records.
- **Bad / risk to accept if the crux goes per-entity.** Provenance integrity would move from the database to
  the service layer + a `CHECK`; this must be a conscious choice backed by a publish-path contract test, not a
  default.
- **ADR-0044 is superseded on acceptance**, with its accountability-domain concepts explicitly retained as the
  Phase 3–5 roadmap (not rejected).

## Evidence & skeptical assessment

- **Claim — Model A is as-built and passes 85 pgTAP checks.** State: `reported` / `documented`. Source: Phase
  2 Build Plan §8.2 (the migration set `011`–`015` and its check count). Limitation: that SQL is **not** in
  this repo (`observed`: `supabase/migrations/` holds only `001`–`012`), and I have not re-run those checks
  here; the "proven" claim is proven *in the Build Plan's harness*, not in this repository.
- **Claim — Model B is a proposal with no SQL.** State: `observed`. Source: `supabase/migrations/` contains no
  politician/party/bill/vote/source tables; ADR-0044 marks its accountability half `inferred`/`documented`.
  Limitation: reflects `origin/main` at this commit.
- **Claim — the base table is what makes provenance FK-enforceable; a polymorphic link cannot carry a foreign
  key.** State: `documented` (standard relational semantics; ADR-0044 itself discloses the polymorphic link
  carries no subject FK). Limitation: not re-proven against the as-built `citations` DDL in this repo (it is
  not here yet).
- **Claim — ADR-0044's "anti-pattern" charge against `published_snapshots` is overstated.** State: `inferred`
  from reading `decisions.md` ("Public read model — published projection") against the ADR's wording.
  Limitation: a reading of the standing rules, offered for the team to confirm.
- **Claim — the chosen model encodes the closed Q-2 decisions.** State: `documented`. Source: the Open
  Questions Log (Q-2-01/02/05/06/11, Q-C-07) mapped to Model A's statuses, ticks, locking and function writes.
  Limitation: the mapping is not proof the fields are sufficient; validated only when the migrations run here.

## Honest limits

- The **SFR/SNFR requirements document** that Model B derives from is a Google Doc that could not be read in
  this analysis, so the ERD's fit to its own requirements is judged one step removed. The team's acceptance
  of the base table (crux #4) was made deliberately with the integrity trade-off in view; if a later reading
  of that document surfaces a hard requirement that only a per-entity layout can meet, revisit this ADR.
- This ADR reconciles two proposals (ADR-0044 was *Proposed*, never Accepted) and is the team's accepted
  resolution.
- PR #75 (which merged the ERD) was behind `main` and conflicting at the time of the earlier analysis; the ERD
  landed as ADR-0044 after a renumber.

---

*Reconciles ADR-0044. Companion analysis: the team's "Record Framework vs Accountability ERD" comparison and
its plain-English decision note. Sources: Phase 2 Build Plan §8.2 · `docs/database-diagram.md` + ADR-0044 ·
`decisions.md` · Open Questions Log (Q-2, Q-C) · `supabase/migrations/001`–`012`.*
