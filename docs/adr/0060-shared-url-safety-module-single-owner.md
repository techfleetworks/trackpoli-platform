# 0060. URL-safety primitives are owned by one module (`@/lib/urlSafety`), not re-implemented per editor

Date: 2026-12-15

## Status

Accepted. Consolidation/hygiene change following ADR-0054–0059. It resolves a duplication the fresh-context
reviews of the timeline editor (ADR-0058) and the channels editor (ADR-0059) escalated twice: the `isHttpUrl`
http(s) gate had been copied verbatim into four editors, and the channels editor added a richer,
parser-normalized scheme guard that the others did not share. No behavior changes for end users; this moves
shared logic to one home and adds a mechanical rule so it cannot fragment again.

## Context

By the time the channels editor landed, the codebase held **six** near-identical URL-safety implementations:

- A byte-identical private `isHttpUrl(value)` in `createPolitician`, `promisesEditor`, `positionsEditor`, and
  `timelineEditor` — each a `new URL(value.trim())` parse-guard returning true only for an http(s) scheme.
- `isAbsoluteHttpUrl(value)` in `src/lib/env.ts` — the same http(s) check, no trim, used to validate
  redirect/base URLs (and at the time referenced only by its own test).
- A richer guard in `channelsEditor`: a `parseUrl` returning the parser's **normalized** protocol + host, plus
  a `DANGEROUS_SCHEMES` set, powering `channelHandleError`. This was the only copy hardened (in ADR-0059's
  review) against tab/newline/control-char obfuscation such as `java\tscript:`, which `new URL` normalizes to
  `javascript:` exactly as a browser would.

Duplicated **security** logic is the dangerous kind of duplication: the channels fix proved the plain http(s)
copies were a weaker shape, and nothing stopped the six copies from drifting further apart. The `judge-arch`
reviews flagged this as DRY hygiene with a security dimension and asked that it be centralized and encoded —
the skill's non-negotiable #11 (ratchet a greppable catch into a mechanical rule).

A subtlety the consolidation surfaced and this ADR records as fact: the WHATWG URL parser **strips leading and
trailing ASCII whitespace and C0 control characters, and interior tab/newline/CR**, before parsing. So
(a) a surrounding-whitespace trim is belt-and-suspenders, not load-bearing, and (b) the normalized protocol is
the scheme a browser would act on — which is precisely why a parser-normalized check beats a raw-string
blocklist. An earlier draft comment claiming the parser "does not trim" was wrong and was corrected.

## Decision

1. **One module owns URL safety: `src/lib/urlSafety.ts`.** It exports the primitives and nothing framework- or
   I/O-bound (pure, Node-testable):
   - `parseUrl(value): { protocol, host } | undefined` — the single parse-guard; returns the parser's
     normalized protocol + host, or `undefined` for a non-URL (a bare handle).
   - `isHttpProtocol(protocol): boolean` — the http(s) allowlist predicate.
   - `isHttpUrl(value): boolean` — trims then allowlists; the content-field source-URL gate. Replaces the four
     editor copies.
   - `DANGEROUS_SCHEMES: ReadonlySet<string>` — the executable/exfiltration href schemes
     (`javascript:`/`data:`/`vbscript:`), keyed by normalized protocol.

2. **All call sites import from it.** The four editors import `isHttpUrl`; `channelsEditor` composes `parseUrl`
   + `isHttpProtocol` + `DANGEROUS_SCHEMES` in its unchanged `channelHandleError`; `env.ts`'s
   `isAbsoluteHttpUrl` **delegates** to `parseUrl` + `isHttpProtocol` so there is one parser, while keeping its
   distinct no-trim contract (env/redirect values are configured, not pasted) and its own name and tests.

3. **The allowlist is the safe default; the blocklist is defense in depth.** `isHttpUrl` rejects every
   non-http(s) scheme by construction, so a source-URL field needs no blocklist to be safe. `DANGEROUS_SCHEMES`
   exists for the one surface that must *accept* some non-authority schemes (channel handles: `tel:`,
   `whatsapp:`) yet still reject executable ones — there the normalized-protocol blocklist is required.

4. **A mechanical rule prevents regression.** The arch-gate rule *"Services and domain must not hand-roll URL
   parsing or scheme checks"* forbids inline `new URL(` and local `isHttpUrl`/`parseUrl` under `src/services/**`
   and `src/domain/**`, pointing to `@/lib/urlSafety`. It is proven to detect (a planted `new URL(` in a
   service is flagged). The same rule is written into `src/services/AGENTS.md`.

## Consequences

- **A URL-safety fix is now made once.** The parser-normalized dangerous-scheme guard — the strongest of the
  six shapes — applies everywhere a value flows through these primitives, and a future hardening lands in one
  file with one test suite.
- **New tests at the primitive layer** (`src/lib/urlSafety.test.ts`) cover the obfuscation class
  (`java\tscript:`, `java\nscript:`, `\u0001javascript:`, `data:\n…`) and the contact-vs-authority signal
  (empty host for `tel:`/`whatsapp:`), so the security-relevant behavior is asserted independently of any one
  editor.
- **No end-user behavior change.** Every call site keeps its prior semantics (the editors still trim; channels
  still accepts a bare handle and a contact scheme and rejects an authority URL that is not http(s); env still
  does not trim). The affected unit suites stay green.
- **Scope held deliberately.** `isAbsoluteHttpUrl` keeps its name/home in `env.ts` rather than moving wholesale
  into `urlSafety`, because it guards a different surface (auth redirect/base URLs) with a different (no-trim)
  contract; merging it would entangle auth-redirect validation with content-field validation. It shares the one
  parser via delegation, which is the DRY win without the coupling.

## Alternatives considered

- **Leave the copies.** Rejected: the reviews escalated it twice, and the copies are a *security* shape that was
  already proven weaker than the channels guard.
- **Fold `isAbsoluteHttpUrl` fully into `urlSafety` (make it trim like `isHttpUrl`).** Rejected: that is a
  behavior change in a security-sensitive auth path (redirect validation), for no benefit; delegation gives one
  parser without changing the contract.
- **Add a third-party URL-sanitizer dependency.** Rejected as over-engineering for a four-function need the
  platform URL parser already covers; a new dependency is new supply-chain and audit surface (OWASP A06).
