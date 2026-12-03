# ERD for TrackPoli — Work Summary

Anika Seidlitz · Tech Fleet AI Development Residency · created 2026-11-19 · **renewed 2026-12-03**

> **What this file is.** The canonical, in-repo record of the TrackPoli database-ERD work and the decisions
> behind it. It renews the original 19 Nov summary (previously a PDF and a shareable page) and lives here in
> the repository, next to the code it explains — per the Week 4 lecture: a decision record belongs in
> `docs/`, "not… only in a chat, in Notion, in Google Docs, in FigJam, or on your own computer."

## Goal

Create an entity-relationship diagram (ERD) for the TrackPoli platform — a source-backed, plain-language
political-accountability product for Nigeria — grounded in the gathered requirements and the real repository,
committed to GitHub so the team can align on the data model before more of it is written.

## Inputs used

- **Requirements document** (Google Docs): "TrackPoli Database Schema — Functional & Non-Functional
  Requirements" — 16 functional (SFR) and 16 non-functional (SNFR) requirements.
- **Repository standing rules**: `decisions.md` (Supabase owns facts, Sanity owns prose; published projection;
  one writer per fact) and `data-map.json` (PII classes).
- **Existing schema**: migrations `001`–`012` on `origin/main` (this branch holds `001`–`011` in-tree;
  `012` adds no table or column), read as-built from their SQL.
- **Week 4 (Technical Architecture) lecture + challenge** (AIDR): Fowler's *Patterns of Enterprise Application
  Architecture*, the architecture-pattern catalogue, the ADR recipe card, and the four enterprise-ready promises.
- **Not readable**: the Vision/Scope + EFT board (pasted as images), so MVP-vs-MMP scope is inferred from the
  requirements' MoSCoW "Must" tags.

## What was delivered

A single **whole-database ERD** (`docs/database-diagram.md`), a Mermaid diagram with two layers:

- **Built foundation / auth layer (as-built).** `observed`, rendered from migrations `001`–`012`: `PROFILES`,
  `NOTIFICATION_PREFERENCES`, `ACTIVITY_EVENTS`, `OPERATIONAL_EVENTS`, `RATE_LIMITS`, `POLICY_VERSIONS`,
  `POLICY_ACCEPTANCES`, `SIGN_IN_LOCKOUTS`. Migration `012` (`session_started_at` access-token claim) is a
  `create or replace function` hardening that adds **no table and no column**, so the diagrammed tables are
  unchanged and complete through `012`.
- **Proposed accountability domain (not yet built).** `documented` / `inferred`: `POLITICIANS`, `PARTIES`,
  `OFFICE_TERMS`, `PARTY_MEMBERSHIPS`, `ISSUES`, `STANCES`, `BILLS`, `BILL_ISSUES`, `VOTES`, `PROMISES`,
  `POLICIES` (+ status history), `SOURCES`, and the shared polymorphic `SOURCE_LINKS` provenance table.

Supported by the architecture decision record **ADR-0043** (`docs/adr/0043-trackpoli-database-erd.md`) and a
skill-application receipt.

## Five rules the model encodes — and the enterprise patterns they are

| Rule in the model | Named enterprise pattern (Week 4) |
|---|---|
| Provenance is structural — one shared `SOURCE_LINKS` table; nothing publishes without a source | **Shared polymorphic association** (integrity in the service layer + a `subject_type` CHECK, not a DB foreign key) |
| "Said" (a stance) and "did" (a vote) are distinct, meeting only at a shared `ISSUE` | **Domain-Driven Design** boundaries |
| History is append-only; "current" is derived, never a stored mirror | **Event Sourcing** (append-only log) |
| Publication is a state on the record; the public reads only a published projection | **CQRS** (read model split from write model) |
| Facts live in Supabase, prose in Sanity; `_ref` links, never duplicates | **DDD bounded contexts** |

All five sit inside a **Layered architecture** (presentation / domain / data source), with the domain-layer
logic built as a **Domain Model** (the accountability rules are complex and growing). Full forces, trade-offs,
and how each is checked are in ADR-0043.

## Enterprise-ready: the four promises (Week 4)

- **Reliability** — append-only history + one writer per fact; logs outlive a deleted admin.
- **Scalability** — CQRS read/write split; public reads hit the published projection, never the write path.
- **Maintainability** — one provenance path; patterns named in one place; `_ref` prevents duplication.
- **Security** — structural provenance, RLS to published-only, PII tagged in `data-map.json`.

These are design intents of the proposed model; they become `observed` only once the tables, RLS and the
publish rule are built and tested.

## Deliverables & links

| Artifact | Where |
|---|---|
| Pull request (full governance) | `github.com/techfleetworks/trackpoli-platform/pull/75` |
| ERD file (renders on GitHub) | `docs/database-diagram.md` on branch `docs/trackpoli-erd` |
| Decision record | `docs/adr/0043-trackpoli-database-erd.md` |

## Status & honest limitations (as of 2026-12-03)

- The **foundation half is as-built** through migrations `001`–`012` on `origin/main` (`observed`); this
  branch holds `001`–`011` in-tree (13 behind `main`), and `012` adds no table or column.
- The **accountability half is a proposal to validate** (`documented`): no such tables exist; columns, keys and
  cardinalities are to be confirmed.
- **PR #75 is currently behind `main` and `CONFLICTING`** (`observed`, checked 2026-12-03): `main` has advanced
  ~13 commits since the branch, so the branch needs a rebase/merge and conflict resolution before it can merge.
- **ADR renumbered `0037` → `0043`**: `0037` was taken on `main` by the E2E-11 two-factor ADR, and `0038`–`0042`
  are also in use; `0043` is the next free number.
- **PII classes for the proposed tables are not yet tagged** in `data-map.json`; the untagged-PII gate will
  (correctly) block those tables until they are.
- **MVP scope is inferred** from the "Must" tags, pending the Vision/Scope + EFT board.
- The polymorphic `SOURCE_LINKS` / `STANCES` / `PROMISES` links **cannot carry a database foreign key**;
  integrity for them lives in the service layer + a `subject_type` CHECK, and the diagram draws those edges as
  logical, not enforced.
