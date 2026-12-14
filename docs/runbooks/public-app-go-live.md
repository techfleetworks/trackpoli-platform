# Runbook: releasing the public consumer app at go-live

**Owner:** TrackPoli engineering · **Related:** ADR-0037 (the launch gate), ADR-0036 (the public surface and
its follow-ups).

This runbook covers switching on the public, user-facing TrackPoli app (the Party Directory and the screens
that build on its route group) at go-live, and rolling it back. The code is deployed with every build but
dormant behind the `PUBLIC_APP_ENABLED` flag (ADR-0037), so release is an environment change, not a deploy.

## What "released" means today

- Released screens: the public Party **Directory** (`/admin/app/parties`) and the per-party **profile
  placeholder** (`/admin/app/parties/<slug>`), reading the 6-party typed fixture (not Supabase yet).
- Not yet built (separate PRs, GitHub #97/#98): the green-redesign Profile tabs, Statements, Compare and the
  Filter & sort sheet. They will land in the same `(public)` group and inherit this gate automatically.

## Switch ON (go-live)

1. Set the server env var in the production environment (Vercel project → Settings → Environment Variables,
   Production scope):

   ```
   PUBLIC_APP_ENABLED=true
   ```

   It must be exactly `true` (lowercase). Any other value leaves the app hidden (fail-closed).
2. Apply it. On Vercel an env-var change takes effect for new invocations; a redeploy of the current build is
   **not** required for the flag to read the new value, but confirm on the host that the running deployment
   picks it up (re-trigger the latest deployment if the platform caches env at build). Record which you did.
3. Verify (see **Verification** below) that `/admin/app/parties` renders for an anonymous visitor.

Interim URL note: until ADR-0036 follow-up #1 (own host/subdomain) lands, the public URL is
`https://trackpoli.com/admin/app/parties` — it still carries the `/admin` basePath. Do not advertise a bare
`/app/parties` or `/parties` URL; those 404.

## Roll back (hide again, instant kill switch)

- Unset `PUBLIC_APP_ENABLED`, or set it to anything other than `true` (e.g. `false`). The public routes return
  404 again on the next invocation. No redeploy, no code change. This is the kill switch proven by the
  `@release-safety` scenario in `features/parties/party-directory.feature`.

## Verification

Anonymous (no session), against the target environment:

- Flag ON: `GET /admin/app/parties` → 200, the directory renders; a party card links to
  `/admin/app/parties/<slug>`; an unknown slug → 404.
- Flag OFF: `GET /admin/app/parties` → **404** (not a 302 to `/admin/sign-in`). The 404, not a redirect, is the
  correct hidden state (the middleware treats `/app` as public; the layout returns not-found).
- The admin app is unaffected either way: `/admin`, `/admin/sign-in`, `/admin/parties` behave as before.

Locally: `PUBLIC_APP_ENABLED=true npm run dev` then open `http://localhost:3000/admin/app/parties`; restart
without the var to see the 404.

## Open items to resolve BEFORE the real public launch (not fixed by this gate)

These are tracked follow-ups; the launch gate does not address them:

1. **Own host / subdomain (ADR-0036 #1):** drop the `/admin` prefix from public URLs. Retires this flag.
2. **Supabase published projection (ADR-0036 #2):** replace the fixture reader behind the same `Party` type.
3. **SEO / headers:** the admin app ships `X-Robots-Tag: noindex` and a strict CSP from the middleware
   (`securityHeaders`). Before launch, confirm these are correct for a **public, indexable** page — or carve
   out the `(public)` group — so the public app can be indexed and renders without CSP breakage. Deliberately
   not changed in the launch-gate PR to avoid touching the admin's hardening.
