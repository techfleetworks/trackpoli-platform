import { test } from "@playwright/test";

// Phase 2 full-stack E2E scaffold (E2E2-01…E2E2-08; TP2-12). Gated on E2E_FULL_STACK like the other
// full-stack specs so the credential-free CI run skips it. These are SCAFFOLDS, not yet runnable: they
// need the Phase 2 record-framework UI + DB (TP2-01…TP2-11) and a seeded stack, none of which exists in
// the repo yet (see the Phase 2 remediation plan, §0 gate 3, on the docs/phase-2-source-of-truth branch).
// Each case is a `test.fixme` carrying
// the documented intent and the latency budget it must assert, so the moment the owning tickets and
// staging land, the body is filled in rather than the mapping re-derived. ADR-0076 records why the
// harness is prepared ahead of staging. No fabricated selectors here — only the agreed scenario shape.

const FULL_STACK = Boolean(process.env.E2E_FULL_STACK);

test.describe("Phase 2 records — full-stack lifecycle (E2E2-01…08)", () => {
  test.skip(!FULL_STACK, "requires the full Supabase stack + Phase 2 seed; and the TP2-01…11 UI/DB");

  // E2E2-01 — TP2-02/05/07/08. Full lifecycle for a Party. Budgets: save/submit/verify ≤1s p95; publish ≤2s.
  test.fixme("E2E2-01: create → add manifesto + a citation per Must-tick field → tick → submit → verify (own) → publish; History shows each step", async () => {
    // Given a signed-in Administrator at aal2
    // When they create a Party, add a manifesto and one citation per Must-tick field, tick each field,
    //   submit for review, verify it themselves (Q-2-02 allows the author), then publish
    // Then the record is Published, the public projection shows it, and History lists every step in order
    // And save ≤1s, submit ≤1s, verify ≤1s, publish ≤2s (p95) — NFR2-P1
  });

  // E2E2-02 — TP2-03. Optimistic locking (ADR-0051 / recordVersion). Budget: save ≤1s, detail ≤1s.
  test.fixme("E2E2-02: two admins edit the same Party; the stale save is refused with a conflict prompt; the chosen values are saved", async () => {
    // Given two Administrators open the same Party at the same version
    // When the first saves, then the second saves against the now-stale version
    // Then the second save is refused with version_conflict, nothing is overwritten, and the conflict
    //   prompt lets them re-apply onto the latest; the chosen values are what persist
  });

  // E2E2-03 — TP2-09. Change-published safety. Budget: detail ≤1s.
  test.fixme("E2E2-03: editing a published Party shows 'Changes awaiting review', leaves the live snapshot unchanged, and discard restores it", async () => {
    // Given a Published Party
    // When an Administrator edits it
    // Then the draft shows "Changes awaiting review", the live published snapshot is unchanged (never >1 live),
    //   the compare view shows only changed fields, and discard returns to the published values
  });

  // E2E2-04 — TP2-08. Pre-publish checklist.
  test.fixme("E2E2-04: publishing with an unticked Must-tick field is blocked — Publish is disabled and the checklist explains why", async () => {
    // Given a record with an unticked Must-tick field
    // When an Administrator opens the publish checklist
    // Then Publish is disabled, the checklist names the unticked field, and no snapshot is written
  });

  // E2E2-05 — TP2-11. Source replace/retire. Ties to safeFetch (ADR-0074).
  test.fixme("E2E2-05: deleting a cited Source is refused; replacing it retires the old source and sends the Party back to Awaiting review", async () => {
    // Given a Source cited by a Published Party
    // When an Administrator tries to delete the Source
    // Then it is refused (record_is_cited); replacing the Source retires the old one and the citing Party
    //   returns to Awaiting review
  });

  // E2E2-06 — TP2-10. Delete / restore / purge. 31-day retention.
  test.fixme("E2E2-06: delete a record, find it in Recently deleted with days-left, restore it; a 31-day-old record is purged", async () => {
    // Given a deleted record
    // When an Administrator opens Recently deleted
    // Then it appears with the days left before purge and can be restored; a record past the 31-day
    //   retention window is purged by the scheduled job and cannot be restored
  });

  // E2E2-07 — TP2-11. Link-check banner. Ties to safeFetch + the (deferred) check-source-links job.
  test.fixme("E2E2-07: a source link that fails the check twice raises a broken-link banner; a later success clears it", async () => {
    // Given a Source whose link the checker fetches (safeFetch policy, ADR-0074)
    // When the link fails two consecutive checks
    // Then a broken-link banner is shown on the Source; a later successful check removes it
  });

  // E2E2-08 — all tickets. Authorisation: no anon access; unauthorised callers refused on every route.
  test.fixme("E2E2-08: unauthorised and anonymous callers are refused on every Phase 2 screen, route and DB function", async () => {
    // Given an anonymous caller and a signed-in caller without the required role/aal
    // When they request each Phase 2 screen, route handler and DB function
    // Then every one is refused (not_authorised / no anon read), and nothing writes a Phase 2 table or
    //   calls a Phase 2 function directly from the client
  });
});
