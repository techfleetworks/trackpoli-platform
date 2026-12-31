<!-- Copy to src/services/AGENTS.md (and/or src/lib/AGENTS.md). Loads only when the agent works here. -->
# Rules for services & lib

- **No UI framework, no DOM.** Never import `react`/`react-router`; never touch `window`, `document`, `localStorage`, `sessionStorage`. Plain data in, plain data out - must be testable in Node.
- **Own your types.** A service's/lib's types live beside it (`*.types.ts`), never imported from a component file. The dependency arrow points down (UI → service), never up.
- **One owner per fact.** A service that writes a piece of data is its sole writer; everyone else reads via this service. Likewise a shared domain *type* has one owner: import the cross-cutting `FactOrOpinion` marker from `politicians/politicianTypes`, never from an editor-service re-export (`promisesEditor` / `positionsEditor` re-export it only to preserve existing import paths).
- **One URL-safety owner.** Never hand-roll URL parsing or an http(s)/scheme check in a service or domain file (no inline `new URL(...)`, no local `isHttpUrl`/`parseUrl`). Import `isHttpUrl` / `parseUrl` / `isHttpProtocol` / `DANGEROUS_SCHEMES` from `@/lib/urlSafety` (ADR-0060). The parser-normalized dangerous-scheme guard must live in one place, or it drifts between editors; the arch-gate rule "Services and domain must not hand-roll URL parsing or scheme checks" enforces this. A genuinely new primitive goes into `@/lib/urlSafety` with its own tests.
- **Every failure recovers, retries, or reports** - through the app's reporting spine, not a bare `console.error`.
