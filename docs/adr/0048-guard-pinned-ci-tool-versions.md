# 0048. Make a floating Supabase CLI version impossible to merge (structural guard 5)

Date: 2026-12-05

## Status

Accepted

## Context

ADR-0047 fixed a production-deploy outage whose root cause was a **floating CI tool**: the deploy booted
the Supabase CLI with `supabase/setup-cli@v1` and `version: latest`, a later CLI release reshaped
`supabase migration list`'s output, and the shadow-apply verification — which parsed that output — matched
zero of twelve migrations and failed the fail-closed gate. Every production deploy was blocked. Because the
pipeline auto-deploys on merge with no human approval (ADR-0039), a floating tool version is a direct,
un-reviewed path from "an upstream release shipped" to "no one can deploy."

ADR-0047 did two things: parse the CLI's stable JSON contract, and pin `supabase/setup-cli` to an exact
version (`3.2.0`) across every workflow. The pin is the part that stops the drift — but a pin is only a
value in a file. Nothing stopped a future edit, or a copy-paste into a new workflow, from setting
`version: latest` again and silently re-opening the exact hole. The pin was a fix; it was not yet a
**guarantee**.

This repo's standing pattern for "a safety property that must never silently regress" is a mechanical,
merge-blocking gate with a discriminating test (guard 1 smoke/rollback ADR-0040, guard 2 shadow-apply
ADR-0041, guard 3 Renovate-safety ADR-0042, guard 4 ruleset-drift ADR-0045). This CLI-pin property had no
such gate. The `skill-receipts` entry for ADR-0047 explicitly recorded "a mechanical arch-gate rule
forbidding `version: latest` for setup-cli in workflows is a reasonable future ratchet, not taken in this
PR." This ADR takes that ratchet.

## Decision

Add a mechanical gate — `scripts/check-workflow-cli-pins.mjs`, run as `npm run check:cli-pins` — that scans
`.github/workflows/*.yml` and FAILS if any `supabase/setup-cli` step does not pin an exact `version: X.Y.Z`.
`latest`, a floating tag (e.g. `beta`), a bare major, or an absent `version:` all fail. It is wired into the
`release-deployment-safety` job in `gates.yml`, which is a required status check in
`.github/rulesets/main-protection.json`, so a floating Supabase CLI can no longer merge — and therefore can
no longer reach the auto-deploy pipeline.

The gate is scoped to `supabase/setup-cli` deliberately (arch-encode: a specific, greppable negative rule
beats a vague "pin everything"). That is the exact action whose drift broke a deploy; a broad "every action
must be SHA-pinned" rule is a different, larger decision with its own trade-offs and is not made here. The
scanner is a line-based matcher, not a full YAML parser: it over-flags rather than letting a floating pin
through, and it is proven by `test/workflow-cli-pins.test.mjs` — the detection fails if the check is
neutralised (verifiable-quality-gates), including the precise `version: latest` regression from ADR-0047.

## Considered alternatives

- **Leave it at the ADR-0047 pin (no gate).** Rejected: the pin is a value anyone can edit back to `latest`;
  on a no-human-approval deploy pipeline the regression would ship silently. The whole guard series exists
  because "we fixed the value once" is not the same as "it cannot regress."
- **Pin every GitHub Action by commit SHA and gate that.** A stronger supply-chain posture, but a much larger
  change (every `actions/*`, `supabase/*`, Chrome-setup step) with its own bump-churn, and it is not what
  broke the deploy. Recorded as a possible future ratchet; this ADR fixes the proven failure first.
- **An arch-gate rule in `arch-gate.config.json`.** The arch-gate scans source for the four-questions
  patterns; a workflow-YAML tool-pin rule fits the repo's `scripts/check-*.mjs` + discriminating-test pattern
  (as `check-renovate-safety.mjs` does for the Renovate config) more naturally than the code-oriented
  arch-gate. Chosen for consistency with the sibling config-safety guard.
- **A CODEOWNERS review requirement on the workflow files.** Needs a human on every workflow edit and still
  relies on that human noticing a one-word `latest`. A mechanical check catches it with no reviewer and no
  judgement.

## Consequences

- A floating `supabase/setup-cli` version cannot merge, so the ADR-0047 class of outage (upstream CLI output
  drift blocking the deploy) cannot be reintroduced by an edit or a new workflow — it is structurally
  prevented, not just currently absent.
- The pin must be **bumped deliberately**: raising the Supabase CLI now means editing the exact version in
  every workflow and re-verifying the `migration list` JSON contract (ADR-0047), which is the intended
  friction — a CLI bump is exactly the moment the contract can change.
- The gate is non-vacuous: it reports the number of `setup-cli` steps it checked, and passes a workflow set
  with zero such steps without a false "verified" claim.
- Honest limit: the gate guards `supabase/setup-cli` only. Other floating tool versions (a different action
  on `@latest`, an unpinned Chrome, an `npx` tool with no version) are out of scope and remain guarded only
  by review. The gate proves the pin is present and exact; it does not prove the pinned version itself is
  bug-free — that is what ADR-0047's JSON contract + the shadow-apply gate cover.

## Evidence ledger

| Claim | State | Source | Limitation |
|---|---|---|---|
| The gate fails a `version: latest` setup-cli step | proven | `test/workflow-cli-pins.test.mjs` → "FAILS on version: latest (the ADR-0047 regression)" | fixture YAML stands in for a real workflow |
| The gate fails a setup-cli step with no `version:` | proven | same test → "FAILS when a setup-cli step sets no version at all" | — |
| The gate does not miscredit a later step's version to a version-less step | proven | same test → "does NOT miscredit a later step's version" | line-scanner, not a full YAML parser |
| Every current workflow passes the gate | observed | `npm run check:cli-pins` → "all 6 `supabase/setup-cli` step(s) … pin an exact version" | greps the workflow text at this commit |
| The gate is merge-blocking | documented | `gates.yml` `release-deployment-safety` job runs `check:cli-pins`; that job is required in `.github/rulesets/main-protection.json` | enforced live only once the ruleset is applied (ADR-0043) |
