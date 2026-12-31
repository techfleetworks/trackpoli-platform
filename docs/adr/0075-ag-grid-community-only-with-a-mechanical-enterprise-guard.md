# 0075. AG Grid Community only, with a mechanical Enterprise guard

## Status

Accepted — 2026-12-19. Decides the grid library for the Phase 2 admin record/Parties/Sources lists
(TP2-02 and the other list surfaces) and encodes Q-C-05 ("AG Grid Community; never Enterprise") as a
blocking gate rule. The grid **component** is not built here — it depends on the TP2-01 record data
model, which is not yet landed — so this ADR fixes the library choice and the guard now, and the
rendered grid (with its accessibility/UX bundle) follows when TP2-01 lands. Numbered 0075 to avoid
colliding with ADRs 0052–0074 on the unmerged Phase 3 / safe-fetch branches; `main` holds through 0051.

## Context and Problem Statement

The admin surfaces list and filter records, Parties, and Sources — tabular data with sorting, filtering,
pagination, and selection. AG Grid is the chosen grid (Q-C-05). AG Grid ships in two editions:

- **Community** — free, MIT-licensed, no key.
- **Enterprise** — a paid, per-developer licensed product. Using it without a valid licence key shows a
  watermark and console warnings; using it *with* one is a cost and a legal commitment.

TrackPoli is a free, public-good platform. Q-C-05 already decided Community only. The open problem is not
*which edition* — it is **how to stop Enterprise from creeping in**. Enterprise adoption is a one-way
door: a developer `npm i ag-grid-enterprise` for one convenient feature (set filters, server-side row
model, Excel export, master/detail), it compiles, and the dependency plus its licensing obligation is now
load-bearing and expensive to remove. Convention alone ("we agreed Community") does not survive a deadline.

## Decision Drivers

- **Free and public-good** (project mandate): no paid licence may become load-bearing.
- **One-way-door risk**: an Enterprise import is cheap to add and expensive to unwind — catch it at the
  door, not in review.
- **Enforced, not hoped** (`verifiable-quality-gates`, `arch-encode`): a standing rule beats a convention;
  a rule with no test proving it detects is itself drift.

## Considered Options

- **Option A — AG Grid Community + a mechanical `arch-gate` rule forbidding any Enterprise import, proven
  by a discriminating test.** Enforced on every PR by the existing blocking architecture gate.
- **Option B — Community by convention, enforced in code review.** Zero tooling, but relies on a reviewer
  noticing an import line under deadline — exactly the failure mode this project's gates exist to remove.
- **Option C — AG Grid Enterprise.** Rejected: paid and licence-keyed, contrary to the free mandate; a
  watermark/console nag without a key; a recurring cost and legal obligation with one.

## Decision Outcome

**Chosen: Option A.** AG Grid **Community** is the grid library. A new `arch-gate.config.json` rule,
`"AG Grid Enterprise is forbidden (Community only)"`, forbids across `src/**`:

- `import`/`from "ag-grid-enterprise"` and `"@ag-grid-enterprise/*"` (static, side-effect, and dynamic
  `import()`/`require()` forms — the dynamic patterns accept single-quote, double-quote **and
  template-literal** specifiers, so `import(\`ag-grid-enterprise\`)` does not slip), and
- the `LicenseManager.setLicenseKey(...)` activation call, anchored to the `LicenseManager.` receiver so an
  unrelated symbol named `setLicenseKey` (or a comment mentioning it) is not a false positive.

The rule is in the blocking architecture gate (`npm run check:architecture`, required CI). Its detection is
proven by `test/ag-grid-enterprise-guard.test.mjs` (wired into the `test` job): it asserts the guard flags
each Enterprise form, does **not** false-positive on Community imports, and is **load-bearing** (remove the
rule and the Enterprise import slips through — the mutation case). This is the `arch-encode` ratchet: the
Q-C-05 decision moves from "a reviewer must notice it" to "the gate catches it on every PR."

**Why not Option B:** a convention is not enforced and this repo's whole standard is that gates, not good
intentions, hold the line. **Why not Option C:** it violates the free mandate and adds cost and licensing.

## Patterns applied (`pattern-selector`)

- **Architecture fitness function (guard rule).** Force: a decision that is cheap to violate silently and
  expensive to reverse. Pattern: a mechanical, blocking rule that fails the build on the forbidden import.
  Prevented rot: Enterprise creeping in feature-by-feature. Verified by a discriminating + mutation test.

## Consequences

- **Good:** Enterprise can no longer be adopted silently; the choice is documented and enforced from one
  place; the guard costs nothing per PR and is proven to detect.
- **Cost / limits — the Community feature ceiling.** Community lacks some Enterprise features the admin
  might otherwise reach for: integrated **set filters**, the **server-side / infinite row models**,
  **master/detail**, **row grouping/aggregation/pivoting**, range selection, and built-in **Excel export**.
  Mitigation: TrackPoli's admin lists are moderate-sized and server-paginated at the data layer, so the
  client grid needs only sort/filter/select over a page of rows — within Community. A genuine need that
  Community cannot meet is raised as a new decision (and, if warranted, an alternative library), never met
  by importing Enterprise. A fresh-context review of the guard (logged in `docs/arch-reviews/log.jsonl`)
  hardened it: the dynamic-import patterns now cover template-literal specifiers (closing a backtick
  bypass), and the licence-key pattern is anchored to `LicenseManager.setLicenseKey` so an unrelated
  `setLicenseKey` symbol or a comment is not flagged. A genuinely obfuscated import (a computed or
  concatenated specifier) is beyond any static regex and is out of scope — such a clash would be handled
  with a scoped waiver, not by weakening the patterns.
- **Scope:** the grid component, its column definitions, and its WCAG 2.2 AA / keyboard behaviour are TP2-02
  build work deferred until the TP2-01 record model lands; this ADR commits only the library and the guard.
