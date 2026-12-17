import type { PoliticianRecord, RecordStatus } from "./politicianTypes";
import type { ErrorCode } from "./recordErrorCodes";

// Reviewer workspace seam (Epic 6 / ADMIN_BUILD_SPEC §4.12, acceptance 6.6). The reviewer works a verification
// CHECKLIST and records one of three decisions — Verify / Needs correction / Reject — with their identity
// captured. Under the six-status lifecycle (§1, ADR-0051) VERIFY AND PUBLISH ARE TWO DISTINCT HUMAN ACTIONS:
// this seam only moves a record awaiting_review → verified (or → needs_correction / rejected). It NEVER
// publishes — `statusForDecision` cannot return "published". Like every editor seam (ADR-0054..0062), the
// persistence (the `reviews` row + the status change + the audit log) is the Phase 2 write path: the signature
// is the contract, the body validates and returns `write-path-pending` without writing, and an `error` arm is
// present from day one. Pure (no React/DOM/Node I/O); the governance (the checklist, the verify gate, the
// decision→status map) lives here once so the Phase 2 backend reuses it rather than re-deriving it.

/** The five verification checklist items (§4.12 / 6.6.1). Fixed set, in display order. */
export type ReviewChecklistKey =
  | "sourceAttachedDated"
  | "matchesSource"
  | "factOpinionMarked"
  | "noUnresolvedConflict"
  | "pronounCorrect";

export const REVIEW_CHECKLIST: readonly ReviewChecklistKey[] = [
  "sourceAttachedDated",
  "matchesSource",
  "factOpinionMarked",
  "noUnresolvedConflict",
  "pronounCorrect",
];

/** Which checklist items the reviewer has affirmed. */
export type ChecklistState = Readonly<Record<ReviewChecklistKey, boolean>>;

/** A fresh, all-unchecked checklist — the reviewer must affirm each item deliberately. */
export const EMPTY_CHECKLIST: ChecklistState = {
  sourceAttachedDated: false,
  matchesSource: false,
  factOpinionMarked: false,
  noUnresolvedConflict: false,
  pronounCorrect: false,
};

/**
 * A pre-computed signal for a checklist item, derived from the record projection. `ok` — the record supports
 * the item; `warn` — the record contradicts it, so it is `blocked` (the reviewer cannot affirm it until the
 * record is fixed, e.g. a conflict is resolved); `manual` — only a human can judge it (never blocked). The
 * signal is a HINT and a GATE for the derivable items; it never ticks the box for the reviewer.
 */
export type ChecklistSignal = "ok" | "warn" | "manual";

export interface ChecklistItemSignal {
  readonly key: ReviewChecklistKey;
  readonly signal: ChecklistSignal;
  /** When true, the item cannot be affirmed and Verify is gated until the underlying problem is fixed. */
  readonly blocked: boolean;
  readonly hint: string;
}

/**
 * Derive the per-item signals from the record. Only two items are machine-derivable from the list projection:
 * `sourceAttachedDated` (there is at least one source AND a last-checked date) and `noUnresolvedConflict`
 * (`hasSourceProblem` marks an unresolved source conflict/broken link — §6.6.2 says conflicts are NEVER
 * auto-resolved, so this item is BLOCKED until a human resolves it). The other three are human judgments
 * (`manual`) the reviewer attests. Pure and non-mutating.
 */
export function deriveChecklistSignals(record: PoliticianRecord): ChecklistItemSignal[] {
  const hasDatedSource = record.sourceCount >= 1 && typeof record.lastCheckedAt === "string" && record.lastCheckedAt !== "";
  return REVIEW_CHECKLIST.map((key) => {
    switch (key) {
      case "sourceAttachedDated":
        return hasDatedSource
          ? { key, signal: "ok", blocked: false, hint: "A dated source is attached." }
          : { key, signal: "warn", blocked: true, hint: "No dated source yet — attach a source with a date before verifying." };
      case "noUnresolvedConflict":
        return record.hasSourceProblem
          ? { key, signal: "warn", blocked: true, hint: "A source conflict is unresolved — resolve it explicitly before verifying." }
          : { key, signal: "ok", blocked: false, hint: "No unresolved source conflict." };
      default:
        return { key, signal: "manual", blocked: false, hint: "A human check — confirm it against the source." };
    }
  });
}

/**
 * Whether the record may be VERIFIED: every checklist item is affirmed AND no derivable item is blocked (a
 * missing dated source or an unresolved conflict). Independent of the UI, so even a caller that passes a
 * checklist with a blocked item ticked cannot verify (defense in depth). Pure.
 */
export function canVerify(record: PoliticianRecord, checklist: ChecklistState): boolean {
  if (deriveChecklistSignals(record).some((s) => s.blocked)) return false;
  return REVIEW_CHECKLIST.every((key) => checklist[key] === true);
}

/** The reviewer's decision — the `reviews.decision` enum (§2). */
export type ReviewDecision = "approved" | "needs_correction" | "rejected";

/**
 * The status a decision moves the record to. `approved` → `verified` (NOT published — verify and publish are
 * distinct human steps, §1); `needs_correction` and `rejected` are the return branches. This is the single
 * owner of the decision→status mapping, and it can never yield `published`.
 */
export function statusForDecision(decision: ReviewDecision): Extract<RecordStatus, "verified" | "needs_correction" | "rejected"> {
  switch (decision) {
    case "approved":
      return "verified";
    case "needs_correction":
      return "needs_correction";
    case "rejected":
      return "rejected";
  }
}

/** The review a reviewer submits. The reviewer identity (id + name) is captured for the `reviews` row (6.6.1);
 *  `note` explains a return/rejection (required for those) and is optional context for a verify. */
export interface ReviewInput {
  readonly slug: string;
  readonly reviewerId: string;
  readonly reviewerName: string;
  readonly decision: ReviewDecision;
  readonly checklist: ChecklistState;
  readonly note: string;
}

export type ReviewErrorKey = "status" | "reviewer" | "checklist" | "note";
export type ReviewErrors = Partial<Record<ReviewErrorKey, string>>;

/** The review as it would be recorded (the `reviews` row), echoed back by the deferred write path. */
export interface RecordedReview {
  readonly slug: string;
  readonly reviewerId: string;
  readonly reviewerName: string;
  readonly decision: ReviewDecision;
  readonly checklist: ChecklistState;
  readonly note: string;
  readonly resultingStatus: Extract<RecordStatus, "verified" | "needs_correction" | "rejected">;
}

export type SubmitReviewResult =
  | { readonly status: "invalid"; readonly errors: ReviewErrors }
  | { readonly status: "write-path-pending"; readonly review: RecordedReview }
  | { readonly status: "error"; readonly code: ErrorCode };

/**
 * Submit a review decision for a record. Validates and, on a clean pass, returns `write-path-pending` WITHOUT
 * persisting. The rules enforced here (the Phase 2 backend reuses them):
 *  - Only an `awaiting_review` record can be reviewed (any other status is `invalid`).
 *  - The reviewer identity is required and captured (6.6.1).
 *  - `approved` (Verify) requires `canVerify` — every checklist item affirmed AND no blocked item (a missing
 *    dated source or an unresolved conflict). This is the gate "Verify is disabled until every checklist item
 *    passes and conflicts are explicitly resolved" (§4.12), enforced server-side, not just in the button.
 *  - `needs_correction` / `rejected` require a note (you do not bounce a record back with no reason).
 * On success the result carries the resulting status, which can never be `published` — verifying does not make
 * a record public (a separate human publish step does). Persistence (the `reviews` row + the status change +
 * the audit log) is the Phase 2 write path; `error` is its failure arm, carrying a closed §8.4 `ErrorCode`
 * (ADR-0066 G6 / ADR-0069) — not ad-hoc prose — that the feature layer maps to a sentence. The pure function
 * today only produces `invalid` / `write-path-pending`; the Phase 2 body raises the §8.4 codes through `error`.
 */
export async function submitReview(record: PoliticianRecord, input: ReviewInput): Promise<SubmitReviewResult> {
  const errors: ReviewErrors = {};
  if (record.status !== "awaiting_review") {
    errors.status = "Only a record awaiting review can be reviewed.";
  }
  if (input.reviewerId.trim() === "" || input.reviewerName.trim() === "") {
    errors.reviewer = "A signed-in reviewer is required.";
  }
  if (input.decision === "approved" && !canVerify(record, input.checklist)) {
    errors.checklist = "Every checklist item must pass and any conflict must be resolved before verifying.";
  }
  if ((input.decision === "needs_correction" || input.decision === "rejected") && input.note.trim() === "") {
    errors.note = "Give a reason when returning or rejecting a record.";
  }
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }
  // Validated. The `reviews` row, the awaiting_review → <status> transition, and the audit-log entry are the
  // Phase 2 write path. Verifying moves the record to `verified`, NOT `published`.
  return {
    status: "write-path-pending",
    review: {
      slug: input.slug,
      reviewerId: input.reviewerId,
      reviewerName: input.reviewerName,
      decision: input.decision,
      checklist: input.checklist,
      note: input.note,
      resultingStatus: statusForDecision(input.decision),
    },
  };
}

/** The review queue: the records awaiting a human review, in input order. Pure. */
export function reviewQueue(records: readonly PoliticianRecord[]): PoliticianRecord[] {
  return records.filter((r) => r.status === "awaiting_review");
}

/** The reviewer whose decision is captured (6.6.1) — resolved from the session at the route and passed down.
 *  A single shared shape so the page and the workspace do not each re-declare it. */
export interface Reviewer {
  readonly id: string;
  readonly name: string;
}
