# 0056. The Promises editor sets the per-claim trust + publish-rule pattern; persistence stays deferred

Date: 2026-12-12

## Status

Accepted. Extends the edit-seam decision of [ADR-0055](0055-profile-editor-pattern-and-per-field-trust.md)
from a single-record form to a **multi-row claim editor**, and renders inside the detail shell
([ADR-0053](0053-politician-detail-shell-grouped-ia-and-overview-seam.md)). This is the first claim editor,
so the per-claim trust shape and publish-rule helpers it fixes are reused by the other claim editors
(positions, bills, timeline — §4.6–§4.8).

## Context

§4.5 asks for a full CRUD Promises editor: each promise has `text`, a `status` (Done / Under way / Stuck)
with a `status_rationale`, a `made_date`, a source, a fact/opinion marker and a `last_checked_at`. It must
**enforce the publish rules**: no publish without a **dated source**; `is_unavailable` / no-source rows are
blocked from publishing; and **"action is not completion"** — `done` means the promise was fulfilled, not
merely worked on (Epic 3.1.2).

Two forces carry over from ADR-0054/0055: the **admin write/workflow path is Phase 2** (saving a change-set
re-enters the record into `awaiting_review` and writes the `audit_log`, §1), and a **"Save" that silently
does nothing is a lie**. Two new wrinkles are specific to this editor:

- **The status rubric is an open question (§8).** The published editorial definition that officially decides
  Done / Under way / Stuck does not exist yet; §8 lists "publish the Done/Under way/Stuck rubric" as a
  pending decision the editor's `status_rationale` depends on.
- **Sources are a central registry (§6b).** The final source picker references the central `sources` /
  `source_references` registry — "never a free-typed per-item string" — and that registry is Phase 2.

## Decision

1. **Define the edit seam now; defer its implementation** (as ADR-0054/0055). `savePromisesDraft(rows)` is
   the single async entry point; its signature is the contract. Today it validates and returns
   `write-path-pending`; the Phase 2 Supabase body replaces it with no caller change. It carries an `error`
   result arm (plus a `try/catch/finally` backstop in the component) so a future write failure surfaces and
   never hangs the form.

2. **The §4.5 publish rules live in the service, as reusable helpers.** `validatePromises` (save-blocking:
   claim text required unless the row is unavailable; a malformed source URL is an error) and `publishBlockers`
   / `isPublishable` (the softer publish-readiness signal: claim text + a dated source + not unavailable) are
   pure and exported; the component renders their results and never re-implements them. `publishBlockers`
   returns reason codes, not copy, so the view owns wording. This per-claim trust shape (fact/opinion,
   last-checked, is-unavailable, a dated source) is what the other claim editors reuse.

3. **The status rubric is interim and labelled as such.** The Done / Under way / Stuck definitions ship as
   interim help text with a visible note that the official rubric is still being decided (§8), and the editor
   **always captures a `status_rationale`** so the call is justified against whatever rubric lands. The copy
   can be swapped with no code change. "Action is not completion" is stated in the `done` definition.

4. **The source is an interim, documented stand-in.** Each row carries a minimal `{ url, claimDate }` so the
   "dated source" rule has something to check now. This is explicitly the interim for the Phase 2 central
   Sources-registry picker (§6b); it is not the final free-typed-source design, and the ADR records that so a
   later reader does not mistake it for one.

5. **The UI is honest.** A clean save shows "Changes validated — not saved yet"; the form uses `noValidate`
   so the **service** owns validation and its plain-language messages, not the browser's native bubbles.

## Consequences

**Good:** the reusable per-claim trust shape and the §4.5 publish rules ship now, unit-tested and independent
of React and the database; Phase 2 implements one seam body to make Promises — and, by reuse, the other claim
editors — persist; the rules cannot be bypassed because they live in the seam; the surface is proven
end-to-end (browser pass: add a row, blockers clear as text + dated source are entered, "Ready to publish",
honest notice on save). The editor stays usable while the status rubric is undecided.

**Costs / trade-offs:** the editor cannot persist yet, and it starts empty because the list projection does
not carry the record's promises (the full set loads in Phase 2) — accepted, as the alternative (a fake save,
or inventing promise data) is worse. The interim `{url, claimDate}` source is a smaller model than the
central registry; it is deliberately minimal and will be replaced, not extended, in Phase 2. The interim
status definitions are a judgment call pending §8; the captured rationale is what survives the rubric change.

**Alternatives rejected:** (a) build the real Supabase write + status transition now — preempts Phase 2 and
its RLS/audit/lifecycle decisions; (b) build the central Sources registry now to avoid an interim source —
that is its own Phase 2 surface (§6b) and would balloon this PR; (c) put the publish rules in the component —
buries testable domain logic in the view and lets a future editor skip them; (d) block the editor until the
status rubric is published — needlessly stalls data entry when a captured rationale already covers the gap.
