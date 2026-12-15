# 0058. The Timeline editor reuses the claim pattern; "worth checking" is a reader flag, not a publish gate, and there is no withhold toggle

Date: 2026-12-15

## Status

Accepted. Applies the per-claim trust + publish-rule pattern fixed by
[ADR-0056](0056-promises-editor-per-claim-trust-and-publish-rules.md) and
[ADR-0057](0057-positions-editor-nested-claim-and-shared-fact-opinion-owner.md) to the Timeline / Career
editor (§4.7), rendering inside the detail shell's Identity & career group
([ADR-0053](0053-politician-detail-shell-grouped-ia-and-overview-seam.md)). Reuses the shared `FactOrOpinion`
owner promoted in ADR-0057.

## Context

§4.7 asks for a full CRUD Timeline editor over `timeline_events`: each event has a `when_label` (the displayed
"when"), a `when_sort` (an ordering key), a `type` (a closed 8-value enum: office / election_won /
election_lost / party_change / legal_integrity / entered_politics / pre_political / other), an `event`
description, a `worth_checking` flag, and — as a †-marked claim (§2 line 47, §5) — the trust-layer fields (a
dated source, a fact/opinion marker, a last-checked date). It drives the public political timeline (1.1.6).

The same forces as ADR-0054/0055/0056/0057 carry over: the **admin write/workflow path is Phase 2**, a
**"Save" that silently does nothing is a lie**, and sources are ultimately the central registry (§6b, Phase 2).
Three things are specific to this editor:

- **`worth_checking` is an editorial flag FOR READERS, not an admin to-do** (§2 line 57, §95). It renders the
  outlined marker publicly and the Overview surfaces it "separately and calmly" as informational ("N events
  flagged — published for readers, not a task"). It must **not** behave like a blocker or a validation error.
- **Party bands derive from party affiliations** (§4.7), and the party_change ↔ timeline consistency rule
  lives in the party flow (§6a). Neither is this editor's job.
- **A timeline event is a discrete row, not a field within an entity.** The "unavailable, not blank" rule (§5)
  and the withhold toggles in the Promises (`is_unavailable`) and Positions (`no verified position yet`)
  editors exist because a *field* of a known record must publish *something*. A timeline event has no such
  obligation: if it cannot be sourced, you simply do not publish that row.

## Decision

1. **Reuse the edit seam, deferring implementation** (as ADR-0054/0055/0056/0057). `saveTimelineDraft(rows)` is
   the single async entry point; its signature is the contract. Today it validates and returns
   `write-path-pending`; the Phase 2 Supabase body replaces it with no caller change. It carries an `error`
   arm plus a `try/catch/finally` backstop in the component so a future write failure surfaces and never hangs
   the form.

2. **The §4.7 publish rules live in the service.** `validateTimeline` is save-blocking (`whenLabel` and
   `event` are required; a non-empty source URL must be a valid http(s) URL). `publishBlockers` /
   `isPublishable` carry the softer §4.7 / §5 readiness: a when-label, an event, and a dated source (valid
   URL + a source date). All pure, exported, unit-tested; the component renders the results and never
   re-implements them. `publishBlockers` returns reason codes, not copy.

3. **`worth_checking` is deliberately kept out of the publish rules.** A flagged event is **publishable** and
   is published **with** the reader-facing flag; `publishBlockers` ignores it, and a service test asserts a
   `worthChecking: true` row stays publishable. The UI copy states plainly that it is a reader-facing marker,
   **not** an admin to-do, and that it does not stop publication — so no one mistakes it for a blocker.

4. **No withhold toggle for a discrete row.** Unlike Promises/Positions, this editor has no
   `is_unavailable` / `no verified position yet` control: an unsourced event is simply not publishable
   (`publishBlockers` → `no-source`), and an event that cannot be verified is not added. This is a conscious
   departure from the sibling editors, recorded here so a later reader does not "restore" a toggle that would
   be meaningless for a list row.

5. **Party bands / party_change consistency are out of scope.** The editor can create a `party_change`-typed
   event, but the derived party bands (§4.7) and the party-edit → timeline-row rule (§6a) belong to the party
   flow, not here. The description copy says the bands come from affiliations, not from this editor.

6. **`FactOrOpinion` is read from its one owner — directly, not via a re-export.** The service imports the
   marker from `politicianTypes` for its own `TimelineRow` type, and the Timeline feature layer (component +
   messages) imports it **straight from `politicianTypes`** too. This editor does NOT re-export it. The
   `services/AGENTS.md` rule is "import `FactOrOpinion` from `politicianTypes`, never from an editor-service
   re-export"; the Promises/Positions editors re-export it only to preserve import paths that existed before the
   rule, but this editor is new code, so it follows the rule directly. (This supersedes an earlier draft of this
   ADR that added a re-export; the fresh-context review flagged the contradiction with the rule, and it was
   removed.) `TimelineEventType` is owned locally by this service.

7. **The manual `sort` column is deferred.** The §2 schema lists two ordering keys — `when_sort` (a sortable
   date) and `sort` (a manual drag-order index). This editor models only `whenSort`: it adds rows in insertion
   order and `whenSort` carries chronological ordering. A manual drag-to-reorder `sort` is a Phase-2 concern
   (it needs a reordering UI and the persisted write), so it is intentionally unmodeled here, not an oversight.

8. **The UI is honest.** A clean save shows "Changes validated — not saved yet"; the form uses `noValidate`
   so the **service** owns validation and its plain-language messages.

## Consequences

**Good:** the Identity & career timeline ships reusing the proven pattern; the §4.7 publish rules live in the
seam and cannot be bypassed; the reader-vs-admin distinction of `worth_checking` is encoded and tested, so a
flagged event can still be published; the surface is proven end-to-end (browser pass: add an event, three
blockers clear as when + event + dated source are entered, toggling "worth checking" leaves it "Ready to
publish", honest notice on save). Unit + component suites green (21 new tests).

**Costs / trade-offs:** the editor cannot persist yet, and it starts empty because the list projection does
not carry the record's timeline (the full set loads in Phase 2) — accepted, as a fake save or invented data is
worse. The interim `{ url, date }` source is a smaller model than the central Sources registry; deliberately
minimal, to be replaced not extended in Phase 2. `whenSort` is captured as an optional ordering date rather
than a derived value; the final ordering may compute it, but a minimal explicit field is enough now.

**Alternatives rejected:** (a) build the real Supabase write + lifecycle now — preempts Phase 2 and its
RLS/audit decisions; (b) treat `worth_checking` as a publish blocker or an admin to-do — directly contradicts
§2/§95, which define it as a reader flag; (c) add an `is_unavailable`/withhold toggle for parity with the
sibling editors — meaningless for a discrete list row and would invite publishing a blank event; (d) build
party-band derivation or the party_change→timeline rule here — that is the party flow's job (§4.7 / §6a) and
would balloon this PR; (e) put the publish rules in the component — buries testable domain logic in the view.
