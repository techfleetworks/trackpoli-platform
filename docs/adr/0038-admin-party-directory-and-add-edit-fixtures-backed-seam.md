# 0038. Admin Party Directory and Add/Edit Party on a fixtures-backed draft seam, schema deferred

Date: 2026-12-14

## Status

Accepted

Deciders: TrackPoli engineering. Related: ADR-0036 (the public consumer Party Directory surface and its
fixture-backed published projection), ADR-0011 (compose shadcn/ui; no raw controls or ad-hoc colour),
ADR-0012 (middleware is routing only; RLS is the real authorization boundary), ADR-0014/0018 (basePath
routing). Epic 1.5 (Party Profile & Directory).

## Context and Problem Statement

The editorial team needs back-office screens to create, edit and manage the party data behind the
citizen-facing directory and profile. The citizen directory already ships (ADR-0036), reading **in-repo
fixtures** behind a typed service seam (`listParties`), with a deliberately slim *published projection*
type. The richer admin data model the editorial team works on — registration, ideology/position,
leadership, structure, electoral record, coalitions, and sources with correction history, plus their
controlled vocabularies — **exists nowhere yet**: there are no party tables in Supabase (migrations 001–011
are all auth/profiles/activity), and no admin types.

Real party data is imported from INEC later, so building the full relational schema, RLS and edit
edge-functions now would commit irreversible data-model decisions ahead of that import and ahead of a
reviewable UI. We need the admin Party Directory (list) and the Add/Edit Party form **first**, so the data
model and screens can be verified, without blocking on the datastore.

## Decision Drivers

- Deliver reviewable screens now; do not commit an irreversible schema before the INEC import defines the
  real shape (enterprise-architecture-standards: size the decision to the system's actual current state).
- Match the surrounding code: the public directory already shipped UI + a typed service seam over fixtures.
- Keep business logic (filter/sort, completeness, derived source status) out of the components
  (`decisions.md` boundary rule), and keep the admin **draft** distinct from the public **published
  projection** (`decisions.md` data-ownership rule).
- No speculative structure (pattern-selector): do not build plumbing that does nothing today.

## Considered Options

- **Full Supabase schema + RLS + edit edge-functions now**, then the UI. Largest; commits irreversible
  data-model decisions before the INEC import and before any screen is verified.
- **Schema design only** (ADR + draft migration), no UI. Decides the shape first but ships nothing a
  reviewer can use, and still guesses the model ahead of the import.
- **Fixtures-backed UI on a typed draft seam now; defer the schema.** The admin types + sample fixtures +
  an async list service + a validating write seam, behind stable signatures the real datastore slots into
  later. (Chosen.)

## Decision Outcome

Chosen: **option 3.** Build the admin Party Directory and the Add/Edit Party form against a fixtures-backed
**draft** seam under `src/services/parties/`:

- `adminPartyTypes.ts` — the Epic-1.5 admin draft model and the **controlled vocabularies** (registration,
  level, source, election, coalition, results-import) defined once as string-literal unions + value arrays +
  label maps, reused everywhere (never free text). Every missing value is an explicit `null`.
- `admin-parties.fixtures.ts` — clearly-labelled **sample/placeholder** parties (public-record identity
  facts only; sensitive figures left as explicit null placeholders, not invented). The single draft source
  until the Supabase tables land, then deleted.
- `partyProjection.ts` — pure derivations: a party's source status is the **worst-of** its sources, and
  data-completeness is the **share of populated key fields** — computed in one place (one writer), so the
  directory's status/completeness cannot drift from the facts.
- `listAdminParties.ts` (async, auth-checked) + `filterAdminParties.ts` (pure search/filter/sort) +
  `partyFormSchema.ts` (one zod contract, validate-at-the-edge) + `savePartyDraft.ts` (validates; **does not
  persist yet**). The GET route and `useAdminParties` hook mirror the `admins` list exactly.

**Pattern decision (pattern-selector):** a **typed service seam** (Repository/Service-Layer shape) plus
explicit null/placeholder for missing values, chosen over (a) a speculative repository interface with one
fixture implementation (YAGNI) and (b) a no-op POST route + edge stub for the write (plumbing that does
nothing today). The forces — a data source that is *certain* to change (INEC import) and strict layering —
justify the seam; the real guarantees live in the literal-union enums, the zod schema, and the unit tests,
not in the pattern. Reads go through the established route+hook (real loading/error states, matches
`admins`); the write is a pure function because there is nothing to persist. When the schema lands, only the
service/seam bodies change: the UI, types and tests are unchanged.

The "INEC verified" badge and status chips are **derived from source status**, never set per screen.
Ideology/position is stored and labelled **party self-described**. Coalition `active`/`historical` are
distinct states (an active coalition may not carry an end date; enforced by the schema). "Awaiting import"
and "Not publicly documented" are first-class placeholder states.

## Consequences

- Reviewable admin screens now, on `/admin/parties`, `/admin/parties/new`, `/admin/parties/[slug]/edit`,
  with the citizen directory unchanged.
- **Saving does not persist.** The form says so (a draft notice), so a reviewer is not misled.
- The schema, RLS, edit edge-functions and the published-projection derivation are the deferred follow-up;
  `savePartyDraft` and the draft/published split are the join points. The migration-safety, PII and
  retention gates stay vacuously green until that work (no `.sql`, no new PII columns).
- The admin draft and the public published projection are two projections of the same facts; they are
  independent fixtures today and must NOT be "kept in sync" by hand — the published projection is derived
  from the draft when the datastore lands.
