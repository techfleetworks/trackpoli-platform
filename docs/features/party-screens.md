# Party screens

The public, unauthenticated TrackPoli surface for browsing Nigeria's political parties. This is the reference
for what exists, where it lives, how it is released, and what is still to build.

## Overview

A mobile-first (390px, responsive from 320px up), source-backed directory of registered parties. It reads a
**published projection** (verified, denormalized public facts only — never the admin draft tables), stands up
as its own `(public)` route group with no session guard, and is released to visitors by a single launch flag.

- **Brand / design system:** Bold Pines (green), shadcn/ui primitives + semantic tokens only — see
  [the conformance map](../design/green-redesign-design-system-map.md).
- **Decisions:** [ADR-0036](../adr/0036-public-consumer-party-directory-surface.md) (surface placement),
  [ADR-0037](../adr/0037-launch-gate-for-the-public-consumer-surface.md) (launch gate).

## Routes

The whole app sits under `basePath: "/admin"` (next.config.ts), so the public URLs currently carry that prefix
(interim — ADR-0036 follow-up #1 drops it via an own host/subdomain).

| Screen | URL (today) | File |
|---|---|---|
| Party Directory | `/admin/app/parties` | `src/app/(public)/app/parties/page.tsx` |
| Party profile (placeholder) | `/admin/app/parties/<slug>` | `src/app/(public)/app/parties/[slug]/page.tsx` |
| Public shell (frame, skip link, **launch gate**) | — | `src/app/(public)/layout.tsx` |

## What's built vs. planned

**Built and shipped (on `main`):**
- **Party Directory** — list, live text search (name/abbreviation/symbol), an All/Registered quick filter, a
  live result count, party cards linking to profiles. Not-yet-built facets (By state, By level, Filters) render
  disabled and announced "coming soon", never dead links.
- **Party profile placeholder** — resolves a party by slug or 404s on an unknown slug; a real reachable page
  until the full profile lands.

**Designed, not yet built** (prototype + Figma only — GitHub issues #97/#98):
- Party Profile with **Overview / Leadership / Record** tabs
- **Statements — See all**
- **Compare** (pick a party → side-by-side)
- **Filter & sort sheet** (state, level, sort)

The green redesign exists as a preview-only prototype (`public/prototypes/trackpoli-app.html` on the
`prototypes` branch) and Figma frames. It is a **visual spec**, not code — when built, each screen is composed
from the shared design-system primitives (see the conformance map), not the prototype's bespoke CSS.

## Code map

| Layer | File | Role |
|---|---|---|
| Screen (feature) | `src/features/parties/PartyDirectory.tsx` | Client component: search + quick-filter UI state; renders only |
| Screen (feature) | `src/features/parties/PartyCard.tsx` | One directory row (whole row is one link) |
| Chrome | `src/features/public/BottomNav.tsx` | Public bottom nav ("Parties" active; others "coming soon") |
| Service (data seam) | `src/services/parties/listParties.ts` | `listParties(query)` + `getPartyBySlug(slug)` — the only reader |
| Types | `src/services/parties/partyTypes.ts` | The `Party` contract (the seam the data source sits behind) |
| Fixture | `src/services/parties/parties.fixtures.ts` | 6 sample parties standing in for the published projection |
| Launch gate | `src/lib/publicApp.ts` | `publicAppEnabled()` — the release flag resolver |

All filtering/search/read logic lives in the service (boundary rule); screens are presentation + local UI
state only. The `Party` type is the seam: the Supabase published view replaces the fixture behind it with no
UI change (ADR-0036 follow-up #2).

## Data

Six fixture parties (APC, PDP, LP, NNPP, APGA, SDP) with: slug, abbreviation, name, optional symbol, founded
year, level (national/regional), registration status, source status (`inec-verified` / `update-pending`),
state presence. These are **public record, not personal data** (data-map.json unaffected).

## Release / deployment (the launch gate)

Deployed with every build but **dormant** until go-live, gated by one server-side flag:

- **Flag:** `PUBLIC_APP_ENABLED` (server-only, not `NEXT_PUBLIC_`). Only the exact string `"true"` releases the
  surface; anything else (unset/`"false"`/typo) keeps it hidden — **fail closed**.
- **Chokepoint:** `src/app/(public)/layout.tsx` calls `notFound()` when the flag is off, so every current and
  future public screen in the group is gated in one place.
- **Reachability:** `/app` is a public path in the sign-in guard (`PUBLIC_APP_PATHS`, `requireMfa.ts`), so an
  anonymous visitor gets a clean 404 when the flag is off (not a redirect to admin sign-in) and the directory
  when it is on. It is a narrow prefix that cannot match the admin's own segments.
- **Switch on / roll back:** set `PUBLIC_APP_ENABLED=true` in the production env at go-live; unset it to hide
  again instantly — no rebuild. Full steps: [go-live runbook](../runbooks/public-app-go-live.md).

## Design system & accessibility

- Built on shadcn/ui primitives (`Button`, `Input`, …) and Bold Pines semantic tokens only; `check:design-system`
  enforces no raw controls / no colour literals on implemented screens. See
  [the conformance map](../design/green-redesign-design-system-map.md) for the per-screen element mapping and
  the small shared-library additions the redesign needs (a bottom `Sheet` variant; `StatusTag` party/source
  variants).
- WCAG 2.2 AA: semantic landmarks, one `h1`, labelled search, keyboard-operable controls with visible focus,
  `aria-current`/`aria-pressed`, status conveyed as text (never colour-only). Per-criterion verdicts carry a
  `TP-P3` clause in `a11y-conformance.json`. Standing pending item: an axe run on the rendered route.

## Tests & gates

- Unit: `listParties.test.ts`, `PartyCard.test.tsx`, `PartyDirectory.test.tsx`, `publicApp.test.ts`,
  `requireMfa.test.ts` (public-path routing).
- Behavioural: `features/parties/party-directory.feature` (list, search, empty state, quick filter, disabled
  facets, a11y, open-profile, unknown-slug, plus a `@security` fail-closed and a `@release-safety` kill-switch
  scenario for the launch gate).

## Follow-ups (tracked)

1. Green redesign screens — GitHub issues #97/#98 (Profile tabs, Statements, Compare, Filter sheet).
2. Own host / public subdomain so URLs drop `/admin` — ADR-0036 follow-up #1 (retires the launch flag).
3. Supabase published projection replacing the fixture — ADR-0036 follow-up #2.
4. SEO/headers: confirm public pages are indexable (the admin app ships `X-Robots-Tag: noindex` + strict CSP)
   — tracked in the runbook.
