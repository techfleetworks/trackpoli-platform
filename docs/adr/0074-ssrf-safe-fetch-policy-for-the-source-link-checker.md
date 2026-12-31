# 0074. SSRF-safe fetch policy for the source link checker

## Status

Accepted — 2026-12-19. Implements the TP2-11 safe-fetch rules (NFR2-S3) as the pure policy core; the
Deno `check-source-links` Edge Function and its daily schedule remain TP2-11 work, blocked on a
deployable Supabase environment. Numbered 0074 to avoid colliding with ADRs 0052–0073, which exist on
the unmerged Phase 3 (`feat/g6…`) stack; `main` holds through 0051 today.

## Context and Problem Statement

The Phase 2 link checker fetches the `original_url` of each Source to see whether it still responds
(TP2-11). That URL is attacker-controllable: anyone who can get a Source record created controls a
string the **server** will later fetch. A naïve fetch is a textbook Server-Side Request Forgery (SSRF)
hole — point the URL at `http://169.254.169.254/…` (cloud metadata) or `http://10.x`/`127.0.0.1` and the
server becomes a proxy into the private network. `owasp-secure-coding-bdd` (SSRF cheat sheet) and NFR2-S3
require the outbound fetch of a user-supplied URL to be constrained to the public internet.

We need to decide the policy, and **where it lives** so it is both enforced and testable.

## Decision Drivers

- **Security is the point** (`owasp-secure-coding-bdd`): refuse private/loopback/link-local destinations
  *before connecting*, and re-check every redirect hop (open-redirect-to-internal defeats a check-once
  approach). Per-hop re-check does **not** close intra-hop DNS rebinding — see Consequences.
- **One owner per rule** (`decisions.md`): the checker must not re-implement address policy inline.
- **Verifiable now, not when staging exists** (`verifiable-quality-gates`): the policy must be provable by
  unit tests today, without a network, because the deployable Edge Function is blocked.
- **No drift between the tested policy and the deployed one**: the Deno function should run the *same*
  policy it was tested against, not a copy.

## Considered Options

- **Option A — pure, runtime-agnostic policy module in `src/lib/safeFetch.ts` with injected DNS resolver
  and fetch; the Deno Edge Function imports/ports it.** Fully unit-testable now (Vitest covers `src/**`),
  one owner, and the function runs the proven code.
- **Option B — write the policy directly inside `supabase/functions/check-source-links/safeFetch.ts`
  (where TP2-11 lists it).** Matches the ticket's path, but that tree is outside the Vitest glob and is
  Deno-only, so the SSRF matrix could not be proven in this repo now — exactly the verification this
  change exists to provide.
- **Option C — rely on an allow/deny list of hostnames.** Rejected: hostnames don't bound the *address*
  connected to; rebinding and CNAMEs bypass it.

## Decision Outcome

**Chosen: Option A.** The policy is `src/lib/safeFetch.ts`:

1. **https only.** Every hop must be `https:`; `http:` and all other schemes are refused (`blocked_scheme`).
2. **Resolve then block.** The host is resolved and the fetch is refused if **any** resolved address is
   private/loopback/link-local/unspecified — IPv4 (`0/8`, `10/8`, `127/8`, `169.254/16`, `172.16/12`,
   `192.168/16`), IPv6 (`::1`, `::`, `fc00::/7`, `fe80::/10`), and IPv4-mapped IPv6 re-checked against the
   IPv4 rules. An unparseable address is refused (fail safe).
3. **Redirects capped and re-checked.** `redirect: "manual"`; at most 3 hops; each target is re-validated
   (scheme + resolve + block) before connecting; a 4th is `too_many_redirects`.
4. **Timeout.** An `AbortController` aborts after 10 s → `timeout` (distinct from `network_error`).
5. **Least data.** `HEAD` only (no body read), `credentials: "omit"` (no cookies/tokens), a fixed
   non-identifying `User-Agent` (`TrackPoli-LinkCheck/1`).

DNS resolution and the actual fetch are **injected dependencies**, so the whole matrix is unit-tested with
no network (`src/lib/safeFetch.test.ts`, 33 cases). The Deno `check-source-links` function (TP2-11) will
call this module rather than re-derive the rule.

**Why not Option B:** the ticket's deployment path is correct for the *function*, but putting the policy
only there would leave it unprovable in this repo today and risk a tested-vs-deployed copy. The function
remains the deployment home; the policy's one owner is `src/lib/safeFetch.ts`.

## Patterns applied (`pattern-selector`)

- **Policy object / pure core + injected IO (ports & adapters).** Force: a security rule must be both
  enforced in production and provable offline. Pattern: a pure function taking `resolve`/`fetchImpl`.
  Prevented rot: an inline, untestable fetch guard. Verified by the Vitest matrix.
- **Fail-safe default.** Force: an unrecognised address must not slip through. Any input that is not a
  parseable public IP is treated as blocked.

## Consequences

- **Good:** SSRF controls are testable and enforced from one module now, before the function can deploy;
  the function will run proven code; the matrix documents the threat model as executable tests.
- **Cost / limits:** the module is the *policy*, not the job — scheduling, the heartbeat, failure counts,
  and the two-failures-in-a-row `link_status` transition (Q-2-10) are still TP2-11, blocked on deploy.
  Blocking on *any* private resolved address can over-refuse a legitimate host that also publishes an
  internal A record; acceptable for a public-source checker. Node/Deno parity rests on using only
  `URL`/`AbortController`/`fetch`; if the function needs Deno-specific resolution, it must feed results
  through this same `isBlockedAddress`.
- **Residual risk — intra-hop DNS rebinding (accepted here, must be closed at deploy).** This module
  vets by resolving the *hostname*, then calls `fetchImpl`, which resolves the hostname **again** and
  connects to whatever it gets. A TTL-0 record that answers public to our check and private to fetch's own
  lookup defeats the guard. Per-hop re-validation closes open-redirect-to-internal (tested) but not this.
  Closing it needs the connection pinned to the **vetted IP** (connect-by-IP with the original `Host`/TLS
  servername, or a custom `lookup`/agent), which a generic injected `fetch` cannot express. The Deno
  `check-source-links` function MUST pin to the vetted address; until it does, this residual stands. IP
  *literal* hosts are not exposed to this gap — they are vetted directly and DNS is skipped.
- **Residual risk — per-hop timeout, no overall deadline.** `timeoutMs` is per hop, so worst case is
  `(maxRedirects + 1) × 10s ≈ 40s` wall-clock for one URL. Acceptable for a batched off-peak checker;
  revisit with a total budget if the job's run time needs bounding.
