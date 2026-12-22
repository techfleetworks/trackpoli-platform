# 0037. Launch gate for the public consumer surface via a server-side PUBLIC_APP_ENABLED flag

Date: 2026-12-07

## Status

Accepted

Deciders: TrackPoli engineering. Related: ADR-0036 (the public consumer Party Directory surface and its
two go-live follow-ups), ADR-0009/0012 (the middleware is routing only; RLS is the authorization boundary),
ADR-0016 (bare root redirects to the /admin basePath).

## Context and Problem Statement

`trackpoli.com` today serves only the invitation-only admin app. The public Party Directory code already
exists (ADR-0036: the `(public)/app/parties` route group, backed by a fixture reader), but the user-facing
app has not launched. We need the public screens to be **switch-on-ready**: deployed with every build, dark
until go-live, then released — and instantly reversible — without a code change or a scramble. Two facts make
this non-trivial:

1. **The screens were not actually reachable by an anonymous visitor.** The admin edge middleware's sign-in
   guard (`decideMfaGate`, ADR-0009) sends any unauthenticated request on a non-public path to
   `/admin/sign-in`, and `/app/*` was not in the public allowlist. So a visitor to `/admin/app/parties` was
   bounced to the admin sign-in, not shown the directory.
2. **There was no release mechanism at all** — no feature flag. "Coming soon" in the UI is inert markup, not a
   runtime switch, so there was no way to keep the surface dark in production yet flip it on at launch.

This ADR settles **how the public surface is released at go-live, and how it stays hidden until then**, as the
smallest safe slice. It does not build the remaining green-redesign screens, move the app off the `/admin`
basePath, or wire Supabase — those are ADR-0036's tracked follow-ups.

## Decision Drivers

- Deployment is not release (release-deployment-safety): turning the public app on or off must be an
  environment decision, not a deploy, and reversible within minutes.
- Fail closed (owasp-secure-coding-bdd): a misconfiguration must keep an unfinished surface **hidden**, never
  expose it.
- One source of truth for the release state, shared by the server layout and the edge middleware.
- Minimal, reviewable change that does not widen admin access or touch the admin's authorization boundary.

## Considered Options

- **A server-side `PUBLIC_APP_ENABLED` flag gating the `(public)` route group at its layout**, plus adding
  `/app` to the middleware's public-path allowlist so an anonymous visitor reaches the gate (and gets a clean
  404 when it is closed).
- **Pursue the ADR-0036 follow-up now: a separate public host / subdomain** so public URLs drop `/admin` and
  the surface is simply deployed there at launch.
- **No gate: leave the screens at `/admin/app/parties` with no link**, documenting the go-live steps only.

## Decision

Chosen: **Option A.** A single server-only env flag, `PUBLIC_APP_ENABLED`, read through a pure resolver
(`src/lib/publicApp.ts`, mirroring `src/lib/config.ts`). The `(public)` route-group layout is the one
chokepoint: when the flag is not exactly `"true"` it calls `notFound()`, so every public route — the current
directory and every screen added to the group later — returns 404 until go-live. Only the exact string
`"true"` releases the surface; unset, `""`, `"false"`, `"1"`, `"TRUE"` and anything else resolve to false, so
the gate **fails closed**. The flag is NOT a `NEXT_PUBLIC_*` var: the browser never reads it.

Separately, `/app` is added to the middleware's public-path set (`PUBLIC_APP_PATHS` in
`src/features/auth/requireMfa.ts`, honoured by `decideMfaGate` and `decideSessionGate`) so an anonymous
visitor is not redirected to the admin sign-in. This is a narrow prefix — it matches `/app` and `/app/…`
only — and the admin's own segments (`/parties`, `/policies`, …) sit directly under the basePath and do not
start with `/app/`, so the allowance cannot expose an admin route. The result: pre-launch, `/admin/app/parties`
returns a clean 404 (not a redirect); at launch, setting `PUBLIC_APP_ENABLED=true` releases it.

Option B is rejected **for now**: it is the right long-term shape (ADR-0036 follow-up #1) but is a larger
hosting/infra decision with its own ADR, and the flag is what makes the surface releasable in the meantime.
This flag's **expiry** is that follow-up — when the public app gets its own host, the gate and the `/app`
allowance are removed. Option C is rejected: it leaves no way to actually turn the app on, and the screens
would stay unreachable (bounced to sign-in).

## Consequences

- **Positive:** go-live is an env change (`PUBLIC_APP_ENABLED=true`), reversible in minutes by unsetting it;
  the surface is dark and fail-closed until then; the gate is one chokepoint that covers every future public
  screen; the middleware change is narrow and cannot widen admin access; RLS remains the authorization
  boundary for all admin data (ADR-0009/0012).
- **Negative / known limitation:** this is a release toggle, so it is a branch in the code and a cleanup that
  is now owed (flag hygiene): it must be removed when its expiry lands. The flag is a **release gate, not an
  authorization control** — the public surface is intentionally public once released; it protects nothing and
  guards only whether the content is shown.
- **Follow-up (still tracked by ADR-0036):** the public subdomain/host (#1, which retires this flag) and the
  Supabase published projection replacing fixtures (#2). A third go-live item surfaced here and is recorded in
  `docs/runbooks/public-app-go-live.md`: the admin app ships `X-Robots-Tag: noindex` and a strict CSP from the
  middleware; before the real public launch, confirm those are correct for a public, indexable page (or carve
  out the public group). Not changed here, to avoid touching the admin's hardening.

## How this is verified

- `src/lib/publicApp.test.ts` proves the resolver is off by default and fails closed on every non-`"true"`
  value, on only for `"true"`.
- `src/features/auth/requireMfa.test.ts` proves `/app/*` is reachable without a session while the admin's own
  `/parties` still routes to sign-in (the disconfirming case).
- `features/parties/party-directory.feature` carries a `@security` fail-closed scenario (hidden, not exposed,
  not redirected before go-live) and a `@release-safety` kill-switch scenario (released and hidden again by the
  flag alone), satisfying the `auth-change-needs-security-scenario` routing rule.
- The runbook `docs/runbooks/public-app-go-live.md` records the switch-on / rollback steps and the open
  follow-ups.
