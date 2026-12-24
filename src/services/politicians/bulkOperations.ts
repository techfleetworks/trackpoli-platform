import type { PoliticianRecord, RecordStatus } from "./politicianTypes";
import { isHttpUrl } from "@/lib/urlSafety";

// Bulk operations seam (Epic 6 / ADMIN_BUILD_SPEC §4.13, acceptance 6.5). The admin selects records in the
// list and runs one of three bulk actions — Send to review / Change party / Delete — with PARTIAL-FAILURE
// handling: a bulk job is NOT all-or-nothing. Each record is judged independently, an ineligible one is SKIPPED
// with a reason (never silently changed), and a Phase-2 run reports per-item succeeded/failed/skipped so the
// failed subset can be retried (6.5). Two governance rules are enforced here: a bulk change touches ONLY the
// intended records and ONLY the intended field (6.5), and a party change is dated + sourced and couples a
// `party_change` timeline event (§6a), so the party field and the public timeline never drift.
// Like every editor seam (ADR-0054..0063), persistence is the Phase 2 write path: planning + eligibility are
// real, but commit returns `write-path-pending` without writing. Pure (no React/DOM/Node I/O); reuses the
// shared URL-safety owner (ADR-0060) for the party-change source. The governance lives here once; the Phase 2
// backend reuses it rather than re-deriving per-record eligibility.

export type BulkAction = "sendToReview" | "changeParty" | "delete";

/** Parameters for a bulk party change. The change must be SOURCED and DATED (§6a) — both are required, and the
 *  source must be an http(s) URL — because it also creates a dated, sourced `party_change` timeline event. */
export interface ChangePartyParams {
  readonly partyId: string;
  readonly partyAbbreviation: string;
  readonly partyName: string;
  readonly sourceUrl: string;
  readonly effectiveDate: string;
}

/** Per-record eligibility for the chosen action. An ineligible record is skipped with a human-readable reason;
 *  it is never changed (6.5 "updates only intended records"). */
export interface BulkPlanItem {
  readonly slug: string;
  readonly fullName: string;
  readonly eligible: boolean;
  readonly reason?: string;
}

export interface BulkPlan {
  readonly action: BulkAction;
  readonly items: readonly BulkPlanItem[];
  readonly eligibleCount: number;
  readonly skippedCount: number;
  /** The VALIDATED change-party params, carried on the plan so `commitBulkOperation` cannot run a party change
   *  without them (a `changeParty` plan with no `fatalError` always has these). This is what guarantees the §6a
   *  `party_change` timeline coupling at the seam, not at the caller. Absent for the other actions. */
  readonly params?: ChangePartyParams;
  /** When set, the whole operation cannot proceed (e.g. no target party, or an invalid party-change source). */
  readonly fatalError?: string;
}

/** Statuses from which a record can be sent to review (§1 lifecycle): a working draft or a returned record. */
const SENDABLE_STATUSES: readonly RecordStatus[] = ["draft", "needs_correction"];

function sendToReviewEligibility(record: PoliticianRecord): BulkPlanItem {
  const base = { slug: record.slug, fullName: record.fullName };
  if (SENDABLE_STATUSES.includes(record.status)) return { ...base, eligible: true };
  const reason =
    record.status === "awaiting_review"
      ? "Already awaiting review."
      : record.status === "verified"
        ? "Already verified — not a draft."
        : record.status === "published"
          ? "Published — edit it to create a new draft first."
          : "Rejected — reopen it before sending.";
  return { ...base, eligible: false, reason };
}

function changePartyEligibility(record: PoliticianRecord, params: ChangePartyParams): BulkPlanItem {
  const base = { slug: record.slug, fullName: record.fullName };
  if (record.partyAbbreviation === params.partyAbbreviation) {
    return { ...base, eligible: false, reason: `Already in ${params.partyAbbreviation}.` };
  }
  return { ...base, eligible: true };
}

function deleteEligibility(record: PoliticianRecord): BulkPlanItem {
  const base = { slug: record.slug, fullName: record.fullName };
  // A published record is live to the public; bulk-deleting it would yank public data. It must be unpublished
  // first (a deliberate governance call, §8 "which fields are bulk-editable", recorded in ADR-0064).
  if (record.status === "published") {
    return { ...base, eligible: false, reason: "Published — unpublish it before deleting." };
  }
  return { ...base, eligible: true };
}

/**
 * Plan a bulk operation: judge every selected record independently and return per-record eligibility. Pure and
 * non-mutating. For a party change, the params are validated first — a missing target party, an invalid
 * http(s) source, or a missing effective date is a `fatalError` (the whole op cannot run), because the change
 * must be sourced and dated (§6a). An empty selection is a `fatalError` too.
 */
export function planBulkOperation(
  records: readonly PoliticianRecord[],
  action: BulkAction,
  params?: ChangePartyParams,
): BulkPlan {
  if (records.length === 0) {
    return { action, items: [], eligibleCount: 0, skippedCount: 0, fatalError: "No records selected." };
  }
  if (action === "changeParty") {
    if (!params || params.partyId.trim() === "" || params.partyAbbreviation.trim() === "") {
      return { action, items: [], eligibleCount: 0, skippedCount: 0, fatalError: "Choose a target party." };
    }
    if (!isHttpUrl(params.sourceUrl)) {
      return { action, items: [], eligibleCount: 0, skippedCount: 0, fatalError: "A valid http(s) source is required to change party (it is dated and sourced)." };
    }
    if (params.effectiveDate.trim() === "") {
      return { action, items: [], eligibleCount: 0, skippedCount: 0, fatalError: "An effective date is required to change party." };
    }
  }

  const items = records.map((record) => {
    switch (action) {
      case "sendToReview":
        return sendToReviewEligibility(record);
      case "changeParty":
        return changePartyEligibility(record, params as ChangePartyParams);
      case "delete":
        return deleteEligibility(record);
    }
  });
  const eligibleCount = items.filter((i) => i.eligible).length;
  return {
    action,
    items,
    eligibleCount,
    skippedCount: items.length - eligibleCount,
    // A changeParty plan that reached here passed validation, so its params are safe to carry on the plan;
    // commit reads them from here, so the party change can never run without its sourced, dated coupling.
    ...(action === "changeParty" ? { params: params as ChangePartyParams } : {}),
  };
}

/** The dated, sourced `party_change` timeline event a bulk party change couples (§6a), so the party field and
 *  the public timeline never drift. `worthChecking` is always true (a reader-visible "worth checking" flag). */
export interface PartyChangeTimelineEvent {
  readonly type: "party_change";
  readonly date: string;
  readonly sourceUrl: string;
  readonly worthChecking: true;
  readonly summary: string;
}

export function partyChangeTimelineEvent(params: ChangePartyParams): PartyChangeTimelineEvent {
  return {
    type: "party_change",
    date: params.effectiveDate,
    sourceUrl: params.sourceUrl,
    worthChecking: true,
    summary: `Party changed to ${params.partyName} (${params.partyAbbreviation}).`,
  };
}

/** The outcome of one record at commit time. Today only `pending` (would be changed) or `skipped` (ineligible)
 *  — nothing is saved. A Phase 2 run uses the richer `BulkRunOutcome` below. */
export type BulkCommitOutcome = "pending" | "skipped";

export interface BulkCommitItem {
  readonly slug: string;
  readonly fullName: string;
  readonly outcome: BulkCommitOutcome;
  readonly reason?: string;
}

export interface BulkCommitCounts {
  readonly pending: number;
  readonly skipped: number;
}

export type BulkCommitResult =
  | {
      readonly status: "write-path-pending";
      readonly action: BulkAction;
      readonly items: readonly BulkCommitItem[];
      readonly counts: BulkCommitCounts;
      /** For a party change: the coupled timeline event that each eligible record gains in Phase 2 (§6a). */
      readonly timelineEvent?: PartyChangeTimelineEvent;
    }
  | { readonly status: "nothing-eligible" }
  | { readonly status: "error"; readonly message: string };

/**
 * Commit a planned bulk operation. Async from day one so the Phase 2 implementation (which writes the status
 * changes / party field + the coupled `party_change` timeline events / the soft-deletes, each as its own
 * audited write, and reports per-item success or failure) replaces this body behind the same signature. Today
 * it VALIDATES the plan and returns `write-path-pending` WITHOUT writing: eligible records are `pending`,
 * ineligible ones stay `skipped` with their reason. A `fatalError` becomes `error`; an all-skipped plan becomes
 * `nothing-eligible`. The change-party params are read from the PLAN (where `planBulkOperation` put the
 * validated copy), NOT a second argument, so a party change can never be committed without its coupled,
 * sourced, dated `party_change` timeline event (§6a) — the coupling is guaranteed by the seam, not the caller.
 */
export async function commitBulkOperation(plan: BulkPlan): Promise<BulkCommitResult> {
  if (plan.fatalError) return { status: "error", message: plan.fatalError };
  // Defensive: a non-fatal changeParty plan always carries its validated params (planBulkOperation guarantees
  // it). If one ever arrives without them, refuse rather than run a party change with no timeline coupling.
  if (plan.action === "changeParty" && !plan.params) {
    return { status: "error", message: "A party change is missing its source and date." };
  }
  if (plan.eligibleCount === 0) return { status: "nothing-eligible" };
  const items: BulkCommitItem[] = plan.items.map((i) =>
    i.eligible
      ? { slug: i.slug, fullName: i.fullName, outcome: "pending" }
      : { slug: i.slug, fullName: i.fullName, outcome: "skipped", reason: i.reason },
  );
  const counts: BulkCommitCounts = {
    pending: items.filter((i) => i.outcome === "pending").length,
    skipped: items.filter((i) => i.outcome === "skipped").length,
  };
  const result = { status: "write-path-pending" as const, action: plan.action, items, counts };
  if (plan.action === "changeParty" && plan.params) {
    return { ...result, timelineEvent: partyChangeTimelineEvent(plan.params) };
  }
  return result;
}

// --- Partial-failure handling (6.5): the shape a Phase 2 run returns, and the helpers the UI uses to retry. ---

/** The outcome of one record in an executed (Phase 2) bulk run. */
export type BulkRunOutcome = "succeeded" | "failed" | "skipped";

export interface BulkRunItem {
  readonly slug: string;
  readonly fullName: string;
  readonly outcome: BulkRunOutcome;
  readonly reason?: string;
}

export interface BulkRunSummary {
  readonly succeeded: number;
  readonly failed: number;
  readonly skipped: number;
  readonly total: number;
}

/** Count the outcomes of a run. Pure. */
export function summarizeRun(items: readonly BulkRunItem[]): BulkRunSummary {
  const by = (o: BulkRunOutcome) => items.filter((i) => i.outcome === o).length;
  return { succeeded: by("succeeded"), failed: by("failed"), skipped: by("skipped"), total: items.length };
}

/** The records that FAILED and can be retried (partial-failure handling, 6.5). A skipped record is NOT retried
 *  — it was ineligible by rule, not a transient failure. Pure. */
export function retryableItems(items: readonly BulkRunItem[]): BulkRunItem[] {
  return items.filter((i) => i.outcome === "failed");
}

/** Whether every record that was attempted (not skipped) succeeded. Pure. */
export function runFullySucceeded(items: readonly BulkRunItem[]): boolean {
  return items.every((i) => i.outcome !== "failed");
}
