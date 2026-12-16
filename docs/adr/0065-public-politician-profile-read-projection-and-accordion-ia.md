# 0065. The public politician profile reads a published projection and renders a single-page, collapsed-accordion IA

Date: 2026-12-16

## Status

Accepted. Builds on [ADR-0052](0052-admin-record-projection-distinct-from-public-projection.md) (admin
projection distinct from the public published projection), [ADR-0036](0036-public-consumer-party-directory-surface.md)
(the public consumer surface and its published-projection seam), and [ADR-0051](0051-reconcile-the-phase-2-data-model-record-framework-vs-erd.md)
(the six-status record lifecycle — only `published` is ever public). It opens the public **read layer**
(Epics 1–3) that follows the completed admin engine (§4.1–§4.13).

## Context

The admin engine can now create, edit, review, publish and bulk-manage politician records. Nothing a
citizen can reach reads any of it yet: the public consumer surface (`src/app/(public)`) ships only the
Party Directory; the bottom nav's **Reps** destination is an inert "coming soon". The Phase 3 redesign
(Figma `IuroXSMAJAc3Eis66839gh`, page `265:1012` / `1427:92548`) reshaped the politician profile from a
multi-page flow into a **single Wikipedia-style page with sibling accordions, collapsed by default for
low-bandwidth**, each claim carrying its own source (TrackPoli is source-backed).

Forces:

1. **Public must never read draft/unverified rows.** `decisions.md` is explicit — "Public pages read only
   a published, denormalized projection … Nothing public queries draft/unverified rows." A politician held
   at `verified` (checked but deliberately not published, a valid resting state — ADR-0063) must be
   **unreachable** on the public surface, not merely hidden by a filter the UI could forget.
2. **The projection is a different read from the admin record.** The admin `PoliticianRecord` (ADR-0052)
   is a list projection carrying every status and the editor trust signals (missing fields, source
   problems, AI-populated). The public profile needs the opposite: published facts with their sources and
   the per-claim fact/opinion marker, and none of the workflow metadata.
3. **Low-bandwidth, zero-JS, accessible IA.** The redesign's "collapsed accordion, no page loads" must
   degrade to working HTML on a weak connection and be operable by keyboard and screen reader out of the
   box.
4. **Shippable before the write path.** Like every slice so far, the data source is fixtures now and the
   Supabase **published view** later, behind one signature.

## Decision

1. **A separate published profile projection and reader.** Add `src/services/politicians/publicProfile.ts`
   with its own `PublicPolitician` projection (`publicProfileTypes.ts`) and
   `listPublishedPoliticians()` / `getPublishedPolitician(slug)` readers — pure (no React/DOM), fixtures
   now (`publicProfile.fixtures.ts`), the Supabase published view later behind the same signature. This is
   the `getPublishedPolitician(id)` the public read model in `decisions.md` names. It is a **third**
   projection owner, distinct from both `parties` (public) and the admin `PoliticianRecord`: the public
   politician read and the admin politician read are two different reads, never one shared table view.

2. **Published-only is a property of the projection, not a UI filter.** The projection contains only
   published records. A slug that names a non-published admin record (e.g. a `verified`-but-held or a
   `draft` politician) resolves to `undefined` and the route 404s. This is proved by a disconfirming test
   that the held/draft admin slugs are not reachable through the public reader — the boundary lives at the
   read seam, where a forgetful component cannot leak around it.

3. **Reuse the shared fact/opinion owner; own the read shapes.** The per-claim `FactOrOpinion` marker is
   imported from `politicianTypes` (the one cross-cutting owner — services `AGENTS.md`: "one owner per
   fact"), never redefined. The profile's read-model shapes (promise, position, timeline event, channel,
   source citation) are owned by the public projection, the same way the public `Party` type is owned
   separately from the admin record — the duplication with the admin editors' write types is the
   projection boundary, not an accident to DRY away.

4. **Single-page, collapsed accordions built on native `<details>`/`<summary>`.** Each section is a native
   disclosure (`ProfileSection`), collapsed by default, so the page is fully readable and operable with no
   JavaScript — the lowest-bandwidth, most accessible realisation of the redesign's accordion IA (keyboard
   and screen-reader support come free from the native element; no ARIA disclosure wiring to get wrong).
   The hero (name, office, party, verification, last-checked) sits outside the accordions and is always
   visible.

5. **Every claim shows its source; labels report source status, not truth.** Each promise/position/timeline
   claim renders a `SourceCite` (publisher, date, safe external link). The hero's trust chip and the per-claim
   fact/opinion marker are spelled out in words, never colour alone (WCAG 1.4.1), and the source-status
   label states source state ("Verified source" / "Update pending"), not a judgement that a claim is true.

6. **Pronoun is carried by the record but not rendered yet.** This slice's copy is pronoun-neutral, so the
   public projection omits the subject pronoun rather than carry a field nothing renders. When gendered
   public copy lands it reads the pronoun from the record (set from the subject's own usage, never
   inferred — CLAUDE.md/§2), not a guess.

7. **Ship directory + profile together, reachable.** A lean public **Reps** directory
   (`/app/politicians`) lists the published politicians and links into the profile (`/app/politicians/[slug]`),
   and the bottom nav's **Reps** item is wired to it. The profile is the redesign's rich screen; the
   directory is the minimal entry so the profile is never an orphan route (mirroring how the Party slice
   pairs a directory with a profile).

## Consequences

- The public politician slice looks structurally like the parties slice (type + reader + fixtures + tests
  + directory + profile) but is a deliberately independent projection; the Supabase published view later
  replaces only the reader, leaving the `PublicPolitician` contract and the whole UI unchanged. The
  fictional-example fixtures are deleted at that point.
- A non-published record is unreachable publicly by construction, so the common "we forgot to filter the
  status on the public page" leak cannot happen here.
- Zero-JS accordions mean the profile works on a feature phone and under assistive tech with no client
  bundle; richer motion (smart-animate per the Figma prototype) can layer on later as progressive
  enhancement without changing the markup contract.
- The bottom nav's **Reps** destination is now a real screen; **Home**, **Policies** and **More** remain
  "coming soon" until their own slices land.

## Considered alternatives

- **Reuse the admin `PoliticianRecord` on the public page, filtering to `status === "published"`.**
  Rejected: it couples the public surface to the admin projection and makes the no-leak guarantee a UI
  filter a component can forget; ADR-0052 already separated these reads for this reason.
- **Reuse the public `parties` projection shape.** Rejected: a politician profile needs promises,
  positions, a political timeline, channels and per-claim sources — none of which a party directory row
  carries.
- **A JS-driven accordion (Radix/MUI disclosure).** Rejected for this slice: it adds a client bundle and
  ARIA wiring for a behaviour the native `<details>` element gives for free, against the redesign's
  explicit low-bandwidth goal. The native element is the progressive-enhancement base; richer animation
  can be added later without changing the semantics.
- **Carry the subject pronoun in the projection now.** Rejected: nothing in this slice's copy is gendered,
  so the field would be unused data; it is added when gendered public copy lands.
- **Ship the profile alone, without a directory.** Rejected: it would be an orphan route reachable only by
  typing a slug; the lean directory makes the feature navigable and testable end to end, as the Party
  slice does.
