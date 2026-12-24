# 0057. The Positions editor reuses the claim-trust pattern as a nested claim; fact/opinion gets one owner

Date: 2026-12-15

## Status

Accepted. Applies the per-claim trust + publish-rule pattern fixed by
[ADR-0056](0056-promises-editor-per-claim-trust-and-publish-rules.md) to the second claim editor, and renders
inside the detail shell ([ADR-0053](0053-politician-detail-shell-grouped-ia-and-overview-seam.md)). It is the
first editor whose claim is **nested** (a position owns 0..n sourced quotes), and the second consumer of the
fact/opinion marker, which this ADR promotes to a single shared owner.

## Context

§4.6 asks for a full CRUD Positions editor: each position has an `issue`, a plain-language `stance_plain`, a
fact/opinion marker, 0..n sourced, dated `position_quotes` (quote, date, source), and an explicit **"No
verified position yet"** toggle. It drives the public per-claim trust layer (1.1.4). The same forces as
ADR-0054/0055/0056 carry over: the **admin write/workflow path is Phase 2** (a save re-enters the record into
`awaiting_review` and writes the `audit_log`, §1), a **"Save" that silently does nothing is a lie**, and
sources are ultimately the central registry (§6b), which is Phase 2.

Two things are new here:

- **The claim is nested.** Unlike a promise (one row, one source), a position is a parent claim evidenced by
  **many** quotes, each its own sourced, dated item. The §5 "no publish without a dated source" rule therefore
  has to be expressed over the *set* of quotes, not a single field.
- **`fact`/`opinion` now has two consumers.** The Promises editor (ADR-0056) introduced `FactOrOpinion` and
  owned it. Positions is the second claim editor to need the exact same §5 cross-cutting marker. Two local
  copies of one domain primitive is the data-ownership smell the architecture gate exists to catch
  ("one owner per fact", services AGENTS.md).

## Decision

1. **Reuse the edit seam, deferring implementation** (as ADR-0054/0055/0056). `savePositionsDraft(rows)` is
   the single async entry point; its signature is the contract. Today it validates and returns
   `write-path-pending`; the Phase 2 Supabase body replaces it with no caller change. It carries an `error`
   arm plus a `try/catch/finally` backstop in the component so a future write failure surfaces and never
   hangs the form.

2. **Model the position as a nested claim; express the publish rule over the quote set.** A `PositionRow` owns
   a `quotes: PositionQuote[]`. `validatePositions` is save-blocking (the `issue` is always required; the
   `stancePlain` is required unless the row is withheld; every quote needs text; a non-empty quote URL must be
   a valid http(s) URL). `publishBlockers` / `isPublishable` carry the softer §4.6 publish-readiness: a
   position needs an issue, a stance, and **at least one quote that is both sourced (valid http(s) URL) and
   dated** (`isSourcedDatedQuote`). All of it is pure, exported, and unit-tested; the component renders the
   results and never re-implements them. `publishBlockers` returns reason codes, not copy.

3. **The "No verified position yet" toggle is the positions analogue of "mark unavailable."** When on, the row
   is withheld from publish (a single `no-verified-position` blocker) and the stance, fact/opinion marker and
   the whole quotes fieldset disable — but the `issue` stays editable, because it still identifies the row.
   Public rendering shows "No verified position yet", never blank ("unavailable, not blank", §5).

4. **Promote `FactOrOpinion` to one shared owner.** The marker moves to `politicianTypes` (which already owns
   the other §5 cross-cutting primitives — `Pronoun`, `PoliticianLevel`, `RecordStatus`). `promisesEditor`
   now re-exports it from there (no change to its callers' import paths), and `positionsEditor` imports it
   from there. There is exactly one definition; the dependency arrow points at the shared types module, never
   sideways between the two editor services.

5. **The UI is honest.** A clean save shows "Changes validated — not saved yet"; the form uses `noValidate`
   so the **service** owns validation and its plain-language messages.

## Consequences

**Good:** the second claim editor ships reusing the proven pattern, with the nested-quote shape ready for the
remaining editors (timeline §4.7, channels §4.8) that also carry multiple sourced items; the §4.6 publish
rules live in the seam and cannot be bypassed; `FactOrOpinion` has one owner, removing a duplicate before it
spread to a third editor; the surface is proven end-to-end (browser pass: add a position, three blockers clear
as issue + stance + a dated-source quote are entered, "Ready to publish", honest notice on save). Unit + component
suites green (26 new tests).

**Costs / trade-offs:** the editor cannot persist yet, and it starts empty because the list projection does
not carry the record's positions (the full set loads in Phase 2) — accepted, as a fake save or invented data
is worse. The flat `{ quote, date, sourceUrl }` quote is a smaller model than the central Sources registry; it
is deliberately minimal and will be replaced, not extended, in Phase 2. Promoting `FactOrOpinion` touches
`promisesEditor` (one line: local definition → re-export), a scoped, reviewed consistency change.

**Alternatives rejected:** (a) build the real Supabase write + lifecycle now — preempts Phase 2 and its
RLS/audit decisions; (b) keep a second local `FactOrOpinion` in `positionsEditor` — the exact duplicate-owner
drift the gate catches, and it would spread to every later claim editor; (c) model one source per position
instead of a quote set — loses the §4.6 "0..n sourced quotes" shape and cannot represent a position evidenced
by several statements; (d) put the publish rules in the component — buries testable domain logic in the view
and lets a future editor skip them; (e) require the issue to disable under "no verified position yet" — then
the withheld row loses its own identifying label.
