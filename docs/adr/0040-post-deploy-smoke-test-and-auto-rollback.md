# 0040. Post-deploy production smoke test with auto-rollback

Date: 2026-12-02

## Status

Accepted

## Context

ADR-0039 made a merge to `main` auto-deploy to production with **no human approval**: the merge gate is the
full automated check set, and once it is green the Supabase migration, the Edge Functions and the Vercel app
ship from CI with nobody in the loop. That ADR recorded **KNOWN GAP 1**: there is no post-deploy smoke test,
so a build that compiles green but is **broken at runtime** (a missing/wrong production env var, an SSR crash,
a white screen, a bad edge config) reaches users, and the only recovery is the manual `rollback` dispatch —
which depends on a human noticing. With the human reviewer deliberately removed, the automated pipeline has to
catch the runtime-broken deploy too, not just the merge-time problems the pre-merge checks cover.

This is the first of the four structural guards the team asked for to make the pipeline "structurally hard to
fail." It is independent of the ruleset (it changes only the deploy workflow + adds a tested script), so it
can land before `apply-ruleset.sh` is run.

Open points this decision resolves:

1. What proves a just-shipped production deploy actually serves real traffic, with no human watching?
2. What happens automatically when that proof fails, and is the automatic recovery safe?
3. How do we avoid rolling back an **unrelated** prior deploy when the failure happened *before* anything
   reached Vercel?
4. What is explicitly still NOT covered?

## Decision

Add two steps to the `deploy` job in `deploy-production.yml`, after the Vercel deploy, plus a small tested
smoke script. No application code changes.

### A. Smoke-test the exact deployment, on its immutable URL (resolves 1)

- `vercel deploy` prints the deployment URL as its final stdout line; capture it to `$GITHUB_OUTPUT`. The
  smoke test hits **that immutable `*.vercel.app` URL**, not the Cloudflare/production alias, so a failure
  means the build is broken — not that a CDN/DNS record is still warming.
- The check: `GET /admin/sign-in` returns **HTTP 200** and the SSR HTML contains the **sign-in-specific**
  marker `Sign in`, retried with backoff for cold start. `/admin/sign-in` is a **public** route (it is in
  `MFA_PUBLIC_PATHS`), so no credentials are needed. The marker is `Sign in` rather than `TrackPoli Admin`
  on purpose: `TrackPoli Admin` is the **root-layout default** `<title>` (`src/app/layout.tsx`), so it
  appears on *any* 200 that renders the layout — it would prove "the layout booted," not "the sign-in route
  rendered." The sign-in page sets `title: "Sign in · TrackPoli Admin"` (`src/app/sign-in/page.tsx`), so
  asserting `Sign in` proves the sign-in route specifically served — the liveness signal a green build does
  not give.
- **Deployment-protection precondition.** Hitting the immutable `*.vercel.app` URL assumes Vercel
  **Deployment Protection** is *off* for the project; if it is on, that URL returns 401 and redirects to
  Vercel SSO, which would fail the smoke on **every** deploy and auto-rollback every green build. To support
  a protected project, set the repo secret `VERCEL_AUTOMATION_BYPASS_SECRET` (Vercel's "Protection Bypass for
  Automation" value); the smoke CLI then sends it as the `x-vercel-protection-bypass` header. The secret is
  optional and sent only in the request header, never logged. Without it, a protected deploy fails the smoke
  **loud** (never a silent green) — the safe direction, but one to resolve before go-live if protection is on.
- The logic lives in `scripts/smoke-production.mjs` with a detection test `test/smoke-production.test.mjs`
  (run in the `test` gate), matching the repo's tested-gate-script pattern (`check-bundle-size.mjs`,
  `check-migration-safety.mjs`). The workflow step is a thin call to the proven script, never untested inline
  shell (verifiable-quality-gates).

### B. Auto-rollback on smoke failure, scoped to not misfire (resolves 2, 3)

- A "Roll back on smoke failure" step runs `vercel rollback --yes` — the **same command as the existing manual
  `rollback` job**, re-promoting the last known-good deployment.
- It is gated `if: ${{ always() && steps.smoke.outcome == 'failure' }}`. `always()` forces the guard to be
  evaluated despite the failed smoke step; `steps.smoke.outcome == 'failure'` means it fires **only** when the
  smoke step actually ran and failed. If the job failed earlier (migration or build), nothing reached Vercel,
  the smoke step is *skipped* (not *failed*), and the rollback is correctly skipped — so an unrelated prior
  deployment is never rolled back (resolves 3).
- **Why the rollback is safe.** Migrations are **expand-only** (ADR-0009): the migration already applied
  before the Vercel deploy, and the *previous* app version tolerates the new schema. Reverting only the Vercel
  app to the previous deployment therefore cannot meet a schema it does not understand. The DB is deliberately
  **not** reverted (expand-only makes that unnecessary and a contraction is always a separate later change).
- **Fail-loud, never silently green.** The failed smoke step exits non-zero, so the workflow run is red even
  after a successful rollback. A rolled-back deploy always leaves a red run + a `::error::` annotation.

### Options considered

1. **Reuse the public `/admin/sign-in` route as the smoke target (chosen).** Zero new application surface, no
   change to the auth middleware, and it exercises a real SSR render. The repo's own standing rule is not to
   add surface you do not need; the smoke gate's job (catch a runtime-broken boot) is fully served by an
   existing public route.
2. **Add a dedicated `/admin/api/health` liveness endpoint.** Rejected for v1: it is new *unauthenticated*
   public API surface that must be allow-listed in the auth middleware (a security-sensitive edit) to be
   reachable, for no catch the sign-in route does not already give. A health/readiness endpoint that also
   checks DB reachability is a legitimate **separate** SRE decision (it is an unauthenticated availability
   oracle and a small DoS/info surface), deferred to a future ADR if uptime monitoring needs it.
3. **Smoke-test through the Cloudflare/production alias.** Rejected as the primary target: it folds DNS/CDN
   propagation and edge config into the signal, so a pass/fail would be ambiguous right after deploy. The
   immutable deployment URL isolates "did this build serve."
4. **Inline the smoke `curl` in the workflow.** Rejected: an untested gate (verifiable-quality-gates). The
   tested script proves it fails closed on a 500, a non-200, and a 200-without-marker.
5. **No smoke test (status quo / manual rollback only).** Rejected: that is exactly KNOWN GAP 1 under a
   no-human-approval pipeline.

## Consequences

- **A runtime-broken production deploy now auto-recovers.** `[inferred]` from the GitHub Actions
  `always()`/`outcome` expression semantics + the Vercel CLI's documented stdout contract + the tested smoke
  script; reaches `[observed]` only when a real deploy runs the steps green/red — **not yet exercised on a
  real deploy** (the deploy job self-skips until `PRODUCTION_SUPABASE_PROJECT_REF` is set, and Actions secrets
  are unreadable from a non-admin token: HTTP 403).
- **The smoke detection itself is proven now.** `[proven]` `node --test test/smoke-production.test.mjs` — a
  500, a non-200, a redirect, and a 200-with-marker-missing all yield `ok:false`; a cold-start case proves the
  retry re-requests. Re-runnable in CI via the `test` gate.
- **KNOWN GAP 1 (from ADR-0039) is closed** for the Vercel app layer.
- **Residual — Edge Functions are not auto-reverted.** The rollback re-promotes only the Vercel deployment.
  Under expand-and-contract the newly-deployed functions are backward-compatible with the previous app, so
  this is tolerable, but a function that is itself broken at runtime is not caught by an app-route smoke test.
  A function-level health probe is future work. `[documented]`
- **Residual — the smoke marker couples to the sign-in page copy.** The marker `Sign in` must stay present
  in the sign-in SSR (it is in the page `<title>` today). If that changes, the smoke would false-fail. The
  marker is passed as a workflow argument (`--expect`), so it is changed in one place; a renamed title is a
  one-line update. `[observed]` from `src/app/sign-in/page.tsx` (`title: "Sign in · TrackPoli Admin"`).
- **Precondition — Vercel Deployment Protection.** If the project has Deployment Protection on and
  `VERCEL_AUTOMATION_BYPASS_SECRET` is not set, the immutable-URL smoke returns 401 and fails every deploy.
  Resolve before go-live by either leaving production deployments unprotected or setting that secret. The
  failure mode is loud (red run + rollback), not a silent bad ship. Tracked in `docs/TODO.md`. `[documented]`
  from Vercel's deployment-protection + automation-bypass behavior; the project's current protection state is
  `[not-assessed]` (no Vercel config in the repo).
- **Residual — deployment-URL capture assumes `vercel deploy`'s last stdout line is the URL.** `[documented]`
  from the Vercel CLI's non-interactive behavior; if a future CLI version prints a trailing line, the smoke
  URL would be malformed and the step would fail loud (not silently pass), which is the safe direction.
- **Reversible.** Removing the two steps restores the ADR-0039 behavior (deploy, no smoke, manual rollback).

## Evidence ledger

| Claim | State | Re-runnable source | Limitation |
|---|---|---|---|
| The smoke check fails closed on a broken deploy | `proven` | `node --test test/smoke-production.test.mjs` | Tests the logic against a local server, not a real Vercel deploy |
| `/admin/sign-in` is reachable without a session | `observed` | `MFA_PUBLIC_PATHS` in `src/features/auth/requireMfa.ts` | Routing-layer fact; RLS is the real authz boundary |
| The sign-in SSR carries the sign-in-specific marker `Sign in` | `observed` | `src/app/sign-in/page.tsx:6` (`title: "Sign in · TrackPoli Admin"`) vs `src/app/layout.tsx:34` default | Proves the sign-in route rendered, not just the layout; breaks if the title is renamed (marker is a one-line arg) |
| A protected deployment is reachable via the bypass header | `proven` (header is sent) / `documented` (it bypasses) | `test/smoke-production.test.mjs` "sends the Vercel protection-bypass header"; Vercel automation-bypass docs | Project's live protection state not assessed; without the secret a protected deploy fails loud |
| Auto-rollback fires only on a real smoke failure, not an earlier failure | `inferred` | GitHub Actions `always() && steps.smoke.outcome == 'failure'` semantics | Not yet exercised on a real failed deploy |
| Reverting only Vercel is safe | `inferred` | Expand-only migration rule (ADR-0009) + `check:migrations` gate | Holds only while migrations stay expand-only; a contraction would break it |
| The end-to-end auto-rollback works on a real deploy | `not-assessed` | Would need a real production deploy run | Deploy job self-skips until secrets/var set; Actions secrets 403 to non-admin |
