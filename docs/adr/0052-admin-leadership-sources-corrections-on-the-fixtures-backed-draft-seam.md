# 0052. Admin Leadership editor, Sources & verification manager, and cross-party Corrections queue on the fixtures-backed draft seam

Date: 2026-12-14

## Status

Accepted

Deciders: TrackPoli engineering. Related: ADR-0038 (the admin Party Directory + Add/Edit form on a
fixtures-backed draft seam, schema deferred — this ADR extends it), ADR-0036 (the public consumer directory
and its published projection), ADR-0011 (compose shadcn/ui; no raw controls or ad-hoc colour), ADR-0012
(middleware is routing only; RLS is the real authorization boundary), ADR-0014/0018 (basePath routing).
Epic 1.5 (Party Profile & Directory).

## Context and Problem Statement

ADR-0038 shipped the admin Party Directory and the Add/Edit Party form against a fixtures-backed **draft**
seam, with the full editors for Leadership, Sources & verification, and a cross-party Corrections queue
explicitly deferred to "a later round after approval". That round is now in scope. The Add/Edit form carries
only **minimal inline rows** for officers (role + name) and sources (title + url + status); it cannot edit
assumed/term dates, link an officer to a source, reorder party organs, record a source verification, or keep
a correction trail, and there is no cross-party view of what still needs editorial attention.

The datastore is still deferred (no party tables; migrations 001–011 are auth/profiles/activity). Real party
data is imported from INEC later. So, as in ADR-0038, building schema/RLS/edit edge-functions now would
commit irreversible data-model decisions ahead of that import. We need the three deep-edit screens **first**,
reusing the established seam, so the data model and the editorial workflow can be verified without blocking
on the datastore.

## Decision Drivers

- Extend the shipped seam rather than introduce a second data path (enterprise-architecture-standards:
  one source of truth; `decisions.md` boundary and data-ownership rules).
- Keep one validation contract: the deep-edit screens must validate against the **same** zod rules as the
  Add/Edit form, never a re-typed copy, so leadership/sources edited on their own screen cannot diverge from
  the same data edited inline (owasp-secure-coding-bdd: validate-at-the-edge).
- The correction history is an **audit trail**: it must be append-only and tamper-evident
  (compliance-data-lifecycle), enforced in one place, not per component.
- No speculative structure (pattern-selector): do not build a no-op POST route + edge stub for writes that
  persist nothing today.
- The corrections queue is a **read** over the same draft, not a stored list to keep in sync.

## Considered Options

- **Expand the Add/Edit form in place** to hold every field inline. Rejected: one monolithic form for
  identity + full leadership + full sources + verification + corrections is a God-component, hard to review
  and to navigate, and couples unrelated editorial tasks.
- **A second, richer data path** for the deep-edit screens. Rejected: two writers over the same party facts
  is exactly the data-ownership drift the boundary rules forbid.
- **Three focused screens on the ADR-0038 seam**, reusing the nested zod schemas and adding pure domain
  helpers for the two editorial invariants, plus a derived cross-party read projection for the queue.
  (Chosen.)

## Decision Outcome

Chosen: **option 3.** Three screens under the existing admin shell, all on the ADR-0038 draft seam:

- **Leadership editor** (`/admin/parties/[slug]/leadership`): officers (role, name, assumed, term end, and a
  link to one of the party's sources) + party organs (name, reorderable display order). Saves through
  `saveLeadership` — a validated **no-op write seam** that normalises organ order to a dense 0-based
  sequence. `leadershipFormSchema` reuses the exported `officerSchema`/`organSchema`.
- **Sources & verification manager** (`/admin/parties/[slug]/sources`): edit each source, **Verify** (stamps
  today and marks it official), and **Add correction**. Saves the whole sources array through `saveSources`
  (reuses `sourceSchema`). A correction note is validated by `correctionInputSchema` at the edge.
- **Corrections queue** (`/admin/parties/corrections`): a cross-party work list of every source still needing
  attention, via the GET route + `useCorrectionsQueue` hook, mirroring the directory's route+hook exactly.

**Pattern decision (pattern-selector):** no new Gang-of-Four pattern. Extend the ADR-0038 **Service-Layer /
Repository** seam. The one new invariant — an **append-only** correction trail — is encoded as a pure,
immutable domain helper (`appendCorrection` returns a new `SourceRecord` with the prior history preserved in
order; `applyVerification` stamps the date and status), so no component can drop or reorder the trail. The
corrections queue is a **derived read projection** (`buildCorrectionsQueue`), the same shape as the
directory's `toAdminPartyRow`: it is computed from the draft, never stored. Writes stay **pure no-op
functions** (not route + edge stubs) because there is nothing to persist yet; the signatures are the ones the
future write path keeps, so when the schema lands only the seam bodies change. The real guarantees live in
the literal-union enums, the zod schemas, and the unit tests that assert the append-only and immutability
invariants, not in the pattern.

A source "needs attention" unless its status is `official` — stated once in `sourceNeedsAttention`. Queue
rows sort worst-first (missing before needs-review), then by party name. Missing values stay explicit
null/placeholder states ("Never verified", "No source linked"), never blank.

## Consequences

- Three reviewable deep-edit screens now, reachable from the directory row menu ("Edit leadership", "Manage
  sources") and a "Corrections queue" link in the directory header; the citizen surface is unchanged.
- **Saving does not persist** (same as ADR-0038); every screen carries the draft notice so a reviewer is not
  misled. Verifications and corrections update local draft state through the pure helpers and are saved via
  the one write path.
- The append-only correction trail is the join point for the real audit log when the datastore lands; the
  pure helper and its tests are the contract that implementation must keep.
- The corrections queue is a projection, not a table: it must NOT be persisted or "kept in sync" by hand.
- The migration-safety, PII and retention gates stay vacuously green until the schema work (no `.sql`, no new
  PII columns). That schema, RLS, the edit edge-functions, and a live audit log remain the deferred
  follow-up; `saveLeadership`/`saveSources` and the pure helpers are the join points.
