# 0055. The Profile editor sets the edit-seam + per-field-trust pattern; persistence stays deferred

Date: 2026-12-11

## Status

Accepted. Extends the write-seam decision of [ADR-0054](0054-politician-create-write-seam-and-duplicate-detection.md)
from create to edit, and renders inside the detail shell of
[ADR-0053](0053-politician-detail-shell-grouped-ia-and-overview-seam.md). This is the **first editable
surface**, so the pattern it fixes is reused by the later claim editors (promises, positions, timeline,
channels — §4.5–§4.8).

## Context

§4.4 asks the Profile editor to add, to the identity fields: a **pronoun** field (defaults they/them, help
"set from the subject's own/official usage, never inferred"), a **per-field last-checked date**, a
**"mark unavailable"** control so a missing field publishes as "unavailable" rather than blank, and the
**✦ AI-populated** badge. Two of the spec's cross-cutting rules (§5) land here for the first time in an
editable form:

- **Pronoun is never inferred** (also CLAUDE.md): it is always one of three values, set from a source.
- **"Unavailable, not blank"**: the public never sees an invented or blank value; a field with no value yet
  must be *explicitly* marked unavailable.

The same two forces as ADR-0054 apply: the **admin write/workflow path is Phase 2** (the project owner's,
per the teammate hand-off) — saving an edit re-enters the record into `awaiting_review`, writes the
`audit_log`, and leaves the live published version untouched until re-verify + re-publish (§1) — and a
**form whose "Save" silently does nothing is a lie**. But validation and the trust-field rules need no
database, and every later editor will need the same shape.

## Decision

1. **Define the edit seam now; defer its implementation** (as ADR-0054). `saveProfileDraft(input)` is the
   single async entry point the editor calls; its signature is the contract. Today it validates and returns
   `write-path-pending`; the Phase 2 Supabase body replaces it with no caller change. It is `async` from day
   one and carries an `error` result arm (plus a `try/catch/finally` backstop in the component, carried
   forward from ADR-0054's review) so a future write failure surfaces and never hangs the form.

2. **The per-field trust model is the reusable pattern.** Each editable field is a flat value plus an
   optional `FieldMeta` (`lastCheckedAt`, `isUnavailable`, `aiPopulated`). The rules live in the **service**,
   not the view: `validateProfileDraft` errors on an empty *required* identity field (these are structural
   and cannot be "unavailable"); `isPublishReady` encodes "unavailable, not blank" for *optional* fields
   (filled **or** explicitly unavailable). The component imports `OPTIONAL_FIELDS` / `isPublishReady`
   **down** and only renders their results. The later editors reuse `FieldMeta` and these helpers.

3. **Pronoun is typed, not validated.** `Pronoun` is the three-value union, defaulting to they/them, so the
   type makes "empty or inferred" unrepresentable — there is nothing to validate and no way to guess.

4. **The UI is honest.** A clean save shows "Changes validated — not saved yet" (naming the Phase 2 write
   path), never a success toast (`skeptical-audit`). AI-populated is surfaced at record level from the list
   projection's `aiPopulated` flag, with a note that per-field badges arrive with the full record
   (`ai_populated` jsonb, §2) in Phase 2 — rather than invent per-field provenance the projection does not
   carry.

## Consequences

**Good:** the reusable trust-field pattern and the two cross-cutting rules ship now, unit-tested and
independent of React and the database; Phase 2 implements one seam body to make Profile — and, by reuse,
the other editors — persist; the rules cannot be bypassed because they live in the seam; the surface is
proven end-to-end (browser pass: fields seeded, mark-unavailable disables + clears the not-ready warning,
honest notice on save). Pronoun cannot be left empty or inferred.

**Costs / trade-offs:** the editor cannot persist yet — accepted, because a fake save or a session-only
store that loses edits on refresh and diverges from the §1 lifecycle is worse, and persistence is Phase 2's
job. `shortBio` is the only field seeded empty (the list projection does not carry it); it is the natural
place to demonstrate "unavailable, not blank" without inventing data, and the full record will seed it in
Phase 2. Party is **not** editable here: changing party must create a dated, sourced `party_change` timeline
event (§6a), which is the Timeline editor's concern (§4.7), so coupling it into Profile would duplicate that
rule — deliberately deferred.

**Alternatives rejected:** (a) build the real Supabase write + status transition now — preempts Phase 2 and
its RLS/audit/lifecycle decisions; (b) a client/session store so "Save" appears to work — loses data and
misleads; (c) put the validation / publish-ready rules in the component — buries testable domain logic in
the view and lets a future caller (another editor) skip them; (d) a free-typed pronoun or an inferred
default — violates §5 and CLAUDE.md.
