# 0052. Host the public app at the trackpoli.com root; move admin to admin.trackpoli.com

Date: 2026-12-09

## Status

Proposed

Deciders: TrackPoli engineering. Related: ADR-0036 (public consumer surface under an `/app` segment — this
ADR resolves the hosting follow-up it tracked), ADR-0014 (basePath-relative navigation), ADR-0016 (redirect
the bare root to the basePath), ADR-0018 (Bold Pines brand tokens), release-deployment-safety (expand and
contract, instant rollback).

## Context and Problem Statement

The public consumer surface (the Party Directory, and the new Home landing screen) currently serves under
`/admin/app/...` because `next.config.ts` sets `basePath: "/admin"`: the admin app was built first and claims
the whole basePath, and the bare root `/` redirects to `/admin` (ADR-0014/0016). ADR-0036 shipped the public
surface at the interim `/admin/app` path and explicitly recorded the limitation — "the interim URL is
`/admin/app/...`, which is semantically odd for a public page ... deliberate and temporary" — and tracked a
follow-up: "give the public app its own hosting — a distinct basePath or a public subdomain via Cloudflare —
so public URLs drop the `/admin` prefix. That is a separate deployment decision and its own ADR." This ADR is
that decision. A public home/landing page in particular belongs at the product's front door, the bare root
`trackpoli.com`, not at a path nested under the admin basePath. The domain `trackpoli.com` already exists and
is served through Cloudflare and Vercel, so no new domain is registered; the question is how the public and
admin apps share that existing domain.

## Decision Drivers

- A public home/landing page should be reachable at the bare root `trackpoli.com` (canonicalized to `www`),
  the front door of the product.
- The admin app must keep working, stay access-guarded, and never collide with public routes.
- Reuse the existing `trackpoli.com` domain with Cloudflare and Vercel; register no new domain.
- Preserve the public/admin boundary from `decisions.md`: public pages read only a published projection; the
  admin app works on the live draft tables, behind the session guard.
- The rollout must be zero-downtime and reversible (release-deployment-safety): old links keep working via
  redirects, and the change rolls back by reverting a domain assignment and a config change.

## Considered Options

- **Option A — Public at the root, admin on a subdomain.** Serve the public app at `trackpoli.com` (so the
  Home is `trackpoli.com` and the directory `trackpoli.com/parties`) and move the authenticated admin app to
  `admin.trackpoli.com`. Host-based routing selects the surface; the public surface drops the `/admin`
  basePath.
- **Option B — Admin at the root, public on a subdomain.** Keep admin at `trackpoli.com/admin` and give the
  public app its own subdomain, `app.trackpoli.com`. The Home becomes `app.trackpoli.com`, not the bare apex.
- **Option C — Status quo.** Leave the public surface at `/admin/app`. ADR-0036 already judged this interim
  and semantically wrong for a public page.

## Decision

Chosen: **Option A.** Serve the public app at the `trackpoli.com` apex (canonicalized to `www.trackpoli.com`)
so the Home lands at `trackpoli.com` and the Party Directory at `trackpoli.com/parties`, and move the
authenticated admin app to `admin.trackpoli.com`. Both are served from the same Next.js project via
host-based routing on the existing domain. A public product deserves the front door; an `admin` subdomain is
the conventional home for an internal console; and this is the shape ADR-0036 anticipated. Options B and C are
rejected: B leaves the home off the bare apex (weaker as a landing page), and C is the interim state this ADR
exists to retire.

Mechanism (recorded so the follow-up PRs are concrete):

- **DNS (Cloudflare):** add `admin.trackpoli.com` as a proxied record pointing at Vercel; keep the existing
  `trackpoli.com` and `www.trackpoli.com` records.
- **Vercel:** assign `trackpoli.com`, `www.trackpoli.com` and `admin.trackpoli.com` to the project, with
  `www` (public) as the canonical production host.
- **Routing (repo):** drop the blanket `basePath: "/admin"` for the public `(public)` route group so public
  routes serve at the apex; scope the admin app to the `admin.trackpoli.com` host (a host check in
  `middleware.ts`) or keep its own basePath on that subdomain. Revisit ADR-0014 (basePath-relative
  navigation) and ADR-0016 (bare-root redirect) so the public host no longer force-redirects `/` to `/admin`.
- **Link preservation:** add permanent redirects from the old `/admin/app/*` URLs to the new public URLs so
  existing links do not break.

## Consequences

- **Positive:** the Home is the front door at `trackpoli.com`; the admin console is clearly separated on
  `admin.trackpoli.com`; the public/admin boundary is reinforced at the host level; no new domain cost; the
  URLs stop being "semantically odd" (ADR-0036).
- **Negative / cost:** this touches cross-cutting concerns — the basePath, host-based routing in middleware,
  the bare-root redirect (ADR-0016), the basePath-relative navigation helpers (ADR-0014), and every absolute
  link, asset and Open Graph URL. It needs Vercel and Cloudflare configuration changes made outside the
  repository, so part of the work is dashboard config, not code.
- **Security (owasp-secure-coding-bdd, compliance-data-lifecycle):** the public host must have no path to
  admin or draft data — no session on the public host, published-projection reads only, RLS enforced. Auth
  and session cookies must be scoped to the admin host, not to a shared parent domain, unless cross-surface
  SSO is a deliberate, separately-reviewed decision; a CSRF and cookie-domain review is required before the
  cutover.
- **Rollout (release-deployment-safety):** expand and contract. First add the new hosts and the redirects so
  both the old `/admin/app` URLs and the new root URLs work; verify on a preview; then retire `/admin/app`.
  Rollback is reverting the domain assignment plus the routing commit, and the deploy pipeline's existing
  auto-rollback still covers a failed smoke test.
- **Follow-up (still tracked, independent):** replace the fixture reader with the Supabase published
  projection behind the same `listParties` and `getHomeSummary` signatures (ADR-0036's other deferred
  follow-up) — a schema and data decision with its own ADR and migration-safety record.
