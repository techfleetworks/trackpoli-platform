# TrackPoli — team & agent handoff

**Purpose.** A single on-ramp for a new contributor (and their Claude session) to pick up TrackPoli
without re-reading the whole repo first. It summarizes what the project is, how it is built, what is
shipped vs. in flight vs. deferred, the rules every change must obey, and where to look next.

**Last updated:** 2026-12-30. This is a snapshot; the living sources of truth are the files it points
at (`decisions.md`, `docs/adr/`, `docs/TODO.md`). When they disagree with this doc, they win — and
please update this doc in the same change.

> **For a teammate's Claude:** read this file, then `CLAUDE.md`, `AGENTS.md`, and `decisions.md`
> before you touch anything. This repo has a mandatory, CI-enforced architecture gate and an
> always-on enterprise-skills directive. "Done" is not "it works" — see §4.

---

## 1. What TrackPoli is

A trusted, source-backed, plain-language **political accountability platform for Nigeria**. Every
public fact is traceable to a cited source and passes an editorial verification workflow before it is
published. There are two surfaces:

- **Admin app** (built, live) — where administrators sign in, manage parties/politicians/sources, and
  move records through review → verified → published. Served under the `/admin` base path.
- **Public consumer app** (first surface shipped, dormant behind a launch flag) — where the public
  reads the published projection (the Party Directory is the first public screen).

**Production:** `https://www.trackpoli.com` (admin at `/admin/sign-in`, probed live 2026-12-07). The
public app is deployed but gated OFF (see §6, `PUBLIC_APP_ENABLED`).

---

## 2. Stack & architecture

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router), TypeScript, Node ≥ 22 (`.nvmrc` = 22) |
| Facts / auth / workflow | **Supabase** (Postgres + RLS + edge functions) — the system of record |
| Prose | **Sanity** (plain-language explanations, narrative) — human-authored copy only |
| Edge / CDN / security | **Cloudflare** |
| Hosting / CI deploy | **Vercel** |
| Design system | **shadcn/ui** (Radix + Tailwind), vendored into `src/components/ui/` — ADR-0011 |

**The intended shape** (`decisions.md`): `UI (app routes, components) → data hooks → services / domain
→ lib / integrations`. Facts flow down through their owners; the UI never reaches past the
hooks/services layer to a backend. **The browser never calls Supabase directly** — server code and
edge functions do.

**Two ownership rules that are load-bearing:**
- **Supabase owns facts, Sanity owns prose.** One owner per fact; no mirrored/"kept in sync" copies. A
  Sanity doc references a Supabase record id, never duplicates a factual column.
- **Public reads a published projection, not draft tables.** Nothing public queries draft/unverified
  rows; the admin app works on live draft tables.

---

## 3. Repo map (where things live)

```
src/
  app/                       Next.js routes
    (app)/                   authenticated admin shell: parties, politicians, bills, policies,
                             promises, sources, review, admins, settings, import, activity, …
    (public)/app/            public consumer surface (parties directory + [slug] profile)
    api/                     route handlers (auth, mfa, parties, admins, session, settings, terms)
    auth/ mfa/ sign-in/ …    auth flows (sign-in, reset, MFA enrol, Google re-auth, terms)
    gallery/                 design-system component gallery
  components/ui/             shadcn primitives + the hand-built components being migrated out
  features/                  feature modules (auth, parties, parties/admin, settings, shell, public, …)
  services/                  domain/service layer (e.g. services/parties)
  hooks/ lib/ styles/        data hooks, integrations (incl. lib/supabase), tokens/styles
supabase/migrations/         001–012 SQL migrations (profiles, RLS, lockout, sessions, …)
docs/
  adr/                       Architecture Decision Records 0001–0052 (the dated "why")
  setup/                     go-live-wiring.md, tp1-02-credentials.md, multi-dev-deploy.md
  runbooks/                  mfa-device-recovery.md, public-app-go-live.md
  features/                  party-screens.md
  TODO.md                    the deferred-follow-ups backlog (large, authoritative)
  phase2-admin-ui-reconciliation.md   maps the shipped fixtures-first admin UI onto Phase 2
decisions.md                 standing architecture rules (judge-arch reads this)
AGENTS.md                    the always-on engineering rules, short form
CONTRIBUTING.md              the full human PR checklist
.claude/skills/              the vendored enterprise skills + their gate scripts
.github/workflows/           CI: check, gates, e2e, database, deploy-production/staging, ruleset-drift
```

---

## 4. The gate — how "done" is defined here (read this before you commit)

Every change that adds, moves, deletes, or restructures code or schema must pass **both halves** before
it is "done" (where "done" = you claim it complete, or you open/update a PR):

1. **Mechanical gate.** `npm run check:blocking` exits `0` locally and in CI, plus the surface gate for
   anything you touched (e.g. `npm run check:migrations` after a new migration).
2. **Judge review.** The `judge-arch` review returns PASS (or every finding is explicitly waived) and
   is recorded in `docs/arch-reviews/log.jsonl`.

The **only** bypass is an explicit human waiver recorded in `arch-gate.waivers.json` with a reason and
expiry. **Never self-waive because a change looks "trivial."**

**Four questions every change is read against** (`decisions.md` / `AGENTS.md`):
1. **Boundary placement** — business logic out of route handlers and components.
2. **Data ownership** — every fact has exactly one writer.
3. **Dependency direction** — domain code knows nothing of request/response/cookie/HTTP/rendering.
4. **Error handling** — every failure path does exactly one of recover / retry / report.

**Required CI checks on `main` (branch protection, `.github/rulesets/`):**
- `gates` — core gates + any surface gate whose files exist.
- `routing` — a change to a routed surface must ship its required artifact (`routing-rules.config.json`):
  schema → ADR + safe migration; auth → `@security` scenario; UI → accessibility verdict; source → test.
- `receipt` — every PR carries a complete skill-application receipt in `docs/skill-receipts/log.jsonl`
  covering **every** skill (applied with a verbatim quote from the skill, or not-applicable with a reason).
- `arch-review` — the judge-arch review is logged and covers the changed code files.

**The always-on enterprise skills** (`always-on/`, injected via `CLAUDE.md` import + a `.claude`
hook): a set of mandatory skills (architecture, secure coding/OWASP, BDD testing, test strategy,
release safety, SRE readiness, compliance, accessibility, UX, plus the judge/encode/evidence trio).
Any Claude working here must load and apply the relevant ones, and back every factual claim with an
evidence state + re-runnable source + named limitation. See `CLAUDE.md` and `always-on/README.md`.

---

## 5. State of the work

### Shipped & merged (admin app)
- **Phase 1 foundation** — flat `src`, npm, the proven DB layer (ADR-0004).
- **Admin auth** — cookie sessions, enumeration-resistant sign-in, password recovery, lockout owned by
  the DB, mandatory 2FA (forced TOTP, AAL2 step-up, reauth-gated device replacement), safe sessions
  (idle + absolute timeouts, signed activity cookie, scoped sign-out). ADR-0005, 0007–0010, 0038.
- **Role-based access** — three-layer guards (claim → read role → app shell). ADR-0012.
- **Admin management** — invite/onboard admins, authoritative status, delete-then-reinvite. ADR-0020/0021.
- **Profile & security settings** — tabbed shell, self-service account writes. ADR-0022.
- **Design system** — shadcn/ui adoption + Bold Pines brand tokens + variant components. ADR-0011, 0026–0029.
- **Observability & security headers** — Sentry scrubbing, per-request CSP nonce. ADR-0024/0025.
- **Deploy pipeline** — auto-deploy to production on merge to `main`, post-deploy smoke test +
  auto-rollback, shadow-apply migrations against a schema clone, Renovate auto-patching, ruleset
  reconciliation + drift detection, pinned CI tool versions. ADR-0039–0050.
- **Full-stack E2E + NFR-P1** — harness runs sign-in, recovery, two-factor, safe-sessions specs green
  on every PR (PR #67); the Lighthouse NFR-P1 gate is stabilised.

### In flight — the current branch
- **Branch:** `feat/public-party-directory` (84 ahead / 11 behind `origin/main` as of this snapshot).
- **Public Party Directory** (Phase 3, first public consumer surface) + the public launch gate — ADR-0036/0037.
- **Admin Party Directory + Add/Edit form** on a deliberately deferred-persistence seam (fixtures-backed
  draft model, validated no-op writes) — ADR-0038.
- **Admin Leadership editor, Sources & verification manager, cross-party Corrections queue** on the same
  fixtures-backed draft seam — ADR-0052.
- **Uncommitted working changes** (at snapshot time): `src/features/parties/PartyDirectory.tsx` +
  `PartyDirectory.test.tsx`, and a new untracked analysis doc
  `docs/phase2-admin-ui-reconciliation.md` (maps the shipped fixtures-first admin UI onto the Phase 2
  Record Framework; **analysis, not a decision** — the data-model decision is ADR-0051).

### Known blockers (infra, not code) — see `docs/TODO.md` + `docs/setup/go-live-wiring.md`
Several acceptance items are **domain/provisioning-blocked (Q-1-21)**, not missing code:
- SMTP / sending domain (SPF/DKIM/DMARC + Porkbun) → real recovery-email delivery.
- Google OAuth provisioning → live Google sign-in and device-replacement re-auth (E2E-16).
- Supabase project Auth settings (5-min access-token lifetime, Q-1-02).
- Cloudflare edge, Turnstile, Sentry wiring.
- Branch protection: apply the narrow `e2e-acceptance.json` ruleset, then the broader
  `main-protection.json` (needs a second reviewer + the picomatch advisory resolved first).
- The deploy run is still red on the smoke-302 / bypass-secret item (issue #92).

### Next big piece — Phase 2
Turn the fixtures-first admin seams into real persistence + the editorial-workflow engine: a `records`
base table + per-type `parties`/`sources`, first-class `citations`, a six-status review lifecycle,
optimistic locking, and all writes through `security definer` DB functions. The gap and the field-by-
field mapping are written up in `docs/phase2-admin-ui-reconciliation.md`; the decision is ADR-0051.

---

## 6. Running it locally

```powershell
nvm use        # Node 22 (.nvmrc)
npm ci
cp .env.example .env.local   # then fill in values (see docs/setup/tp1-02-credentials.md)
npm run dev                  # Next dev server
```

- `npm run dev:all` — `supabase start && next dev` (full local stack).
- `npm run gen:types` — regenerate `src/lib/database.types.ts` from the local Supabase schema.
- **Env:** secrets (service-role key, SMTP password, Turnstile/Google secrets) live only in the
  service's own settings, never in `.env*` and never in the browser. `.env.example` documents every
  var and where it belongs. The admin app runs under the `/admin` base path
  (`NEXT_PUBLIC_APP_URL=http://localhost:3000/admin`).
- **Public app launch gate:** `PUBLIC_APP_ENABLED` is server-only and OFF by default. Set it to exactly
  `"true"` to release the public surface; unset (or any other value) hides it instantly, no rebuild
  (ADR-0037). Leave it UNSET in production until go-live.

---

## 7. Checks & scripts (run before you claim done)

```powershell
npm run check:blocking     # core architecture gate (must exit 0)
npm run typecheck          # tsc --noEmit
npm run lint               # eslint
npm run test:unit          # vitest
npm run e2e                # playwright
```

Surface gates auto-activate when their files exist — run the relevant one locally after you add that
surface, e.g. `npm run check:migrations` (migrations), `npm run check:pii` (schema PII),
`npm run check:gherkin` / `check:bdd-tags` (features), `npm run check:a11y:axe` (UI). The full list and
what each guards is documented inline in `package.json` scripts and in `CONTRIBUTING.md`.

---

## 8. The PR workflow (the human + agent contract)

For each PR (see `CONTRIBUTING.md` for the full checklist):
1. Make the change; keep it inside the intended layer shape.
2. If it touches a routed surface, ship the required artifact (ADR, migration, `@security` scenario,
   a11y verdict, test).
3. `npm run check:blocking` green locally.
4. Run the `judge-arch` review in fresh context; resolve or explicitly waive every finding; record it in
   `docs/arch-reviews/log.jsonl`.
5. Append a complete skill-application receipt to `docs/skill-receipts/log.jsonl` (every skill: applied
   with a verbatim quote, or not-applicable with a reason). `npm run check:receipt` verifies it.
6. Open the PR using the committed template; CI's `gates` / `routing` / `receipt` / `arch-review` checks
   must pass. A human still reviews — the gates prove artifacts exist, not that the work is correct.

**Conventions:** conventional-commit messages (`feat(parties): …`, `fix(ci): …`, `docs(adr): …`); ADRs
are append-only and numbered (note there are a couple of duplicate numbers in the 0037/0038/0052 range
from parallel branches — check `docs/adr/` before picking the next number); governance logs
(`docs/arch-reviews/log.jsonl`, `docs/skill-receipts/log.jsonl`) are **append-only** — preserve ordering.

---

## 9. Starting points for a new Claude session

1. Read `CLAUDE.md` → `AGENTS.md` → `decisions.md` (rules first).
2. Skim `docs/TODO.md` for the live backlog and what's blocked on infra vs. code.
3. For the current work, read the ADRs 0036/0037/0038/0052 and
   `docs/phase2-admin-ui-reconciliation.md`.
4. Before any code, grep for an existing implementation (reuse/extend; don't add a parallel one).
5. Before you say "done": run the gate, run the judge, write the receipt, attach evidence.
