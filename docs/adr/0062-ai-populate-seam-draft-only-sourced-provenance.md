# 0062. AI-assisted population is a governance seam: draft-only, each field sourced, identity and pronoun never AI-filled (§4.11)

Date: 2026-12-15

## Status

Accepted. Applies the write-seam pattern (ADR-0054–0061) to AI-assisted draft population (§4.11, acceptance
6.4). It also records a decision on one of the §8 open governance questions — **which fields AI may populate** —
for the team to confirm.

## Context

§4.11 asks that records can be **AI-populated as draft only**, that the AI-populated fields **and their source**
are visible (the `✦ AI-populated` badge, 6.4.2), and that AI-populated data is **never auto-published**. The
data model (§2) carries `politicians.ai_populated jsonb` mapping **field → source id**.

Forces:

- **The model call AND the write are Phase 2.** There is no LLM backend wired, and persistence is deferred like
  every editor so far. A dialog that claimed to have "populated" fields would be a lie (skeptical-audit), and —
  worse than an empty save — it would risk **inventing politician facts**, which §5 forbids outright ("stored
  and shown as 'unavailable' — never invented"). So the request path must generate nothing and save nothing
  today, and say so plainly.
- **Provenance is a hard requirement, not a nicety.** Acceptance 6.4 requires the source of each AI-populated
  field to be visible. The model (`ai_populated jsonb`) is explicitly field→**source id**, not a boolean. A
  record-level "this was AI-touched" flag (what the profile editor shows today) is not enough.
- **Some fields must never be AI-filled.** The pronoun is set from the subject's own/official usage and is
  **never inferred** (§5/CLAUDE.md); the record's identity (`full_name`) is asserted by an administrator; and
  workflow/trust fields (status, verified, published, last_checked) are human acts, not generated data. The
  spec leaves "which fields AI may populate" open (§8).
- **The governance must live in one place.** When the Phase 2 backend arrives, it must fold model proposals
  into a draft under exactly these rules. If the rules live only in the UI, the backend will re-implement them
  and drift (the same boundary rule as every prior editor).

## Decision

1. **A pure `aiPopulate.ts` service owns the governance; the UI depends down onto it.**
   - `AI_POPULATABLE_FIELDS` is a conservative **allowlist** — `office, constituency, state, lga, shortBio`
     (the descriptive profile fields). `fullName` and `pronoun` are **excluded by type** and surfaced to the
     admin with the reason (`AI_EXCLUDED_FIELDS`); workflow/trust fields are not in the set at all.
   - `AiPopulatedMap` is the `ai_populated` jsonb: each populated field → `{ sourceId, sourceLabel }`. This is
     what the `✦ AI-populated` badge reads, so the **source is visible per field** (acceptance 6.4).
   - `applyAiPopulation(proposals, selected)` is the pure merge the Phase 2 backend reuses. It **skips** any
     proposal that is not allowlisted, not selected, has an empty value (never store an invented blank, §5), or
     **has no source** (an AI-populated field must cite its source). It never emits a status or a published
     flag, so the caller keeps the record a **draft** — nothing here can publish.
   - `requestAiPopulation(record, selected)` is the async seam. Today it only **validates** the selection and
     returns `write-path-pending`; it calls **no model** and **writes nothing**. The Phase 2 body (model call +
     source attachment + draft write that re-enters review) replaces it behind the same signature.

2. **The governance decision (a §8 open question), for the team to confirm:** AI may populate only the
   descriptive fields above; it may **never** populate the pronoun (never inferred) or the identity
   (`full_name`), and never a workflow/trust field. Every AI-populated value is a **draft** and carries a
   **visible source**; nothing AI-populated is ever published without a human check.

3. **The dialog (Figma P24/PD16) is honest.** It lets the admin choose fields, states the governance plainly,
   shows each field's current value and its `✦ AI-populated` source where already populated, and on submit
   reports that nothing was generated or saved (Phase 2) rather than fake a population.

## Consequences

- **Good:** provenance is a typed, tested model (field→source), not a boolean; the three non-negotiables
  (draft-only, sourced, never-published) are enforced in one pure place the backend will reuse; the pronoun /
  identity exclusions are structural, not conventions; the dialog never invents a fact.
- **Cost / trade-off:** the dialog cannot show a live AI preview yet — it is a selection + governance surface
  until the Phase 2 model backend lands. That is the honest state; a fake preview would violate §5.
- **Deferred:** the model call, the source attachment per field, and the draft write (re-entering review) are
  Phase 2. The per-field badge is shown in the dialog now; rendering it inline on the profile form fields
  arrives when the full record's `ai_populated` map is wired (the profile editor still shows the record-level
  badge in the meantime).
- **Follow-up:** the promise-status rubric and this field allowlist are both §8 governance questions for the
  team to confirm.

## Alternatives considered

- **A boolean "AI-populated" flag only** (what the profile editor shows today). Rejected: acceptance 6.4
  requires the **source** to be visible, which a boolean cannot carry.
- **A stub proposer that fills example values** so the dialog shows a live preview. Rejected: it would invent
  politician facts (§5), even as a demo, and tempt a reviewer to treat generated text as real.
- **Governance rules in the dialog.** Rejected: the Phase 2 backend would re-implement them and drift
  (boundary / dependency-direction, the same rule as ADR-0054).
