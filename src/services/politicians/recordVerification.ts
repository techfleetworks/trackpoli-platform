// Verification axis for the admin record projection (ADR-0077). The record carries TWO independent axes:
// `status` (the workflow position: draft → awaiting_review → verified → published) and verification (have
// the facts been confirmed, and WHEN). The team settled the F1 question from the PR #112 review: these are
// a real, separate axis, because a live `published` record can legitimately fall out of verification (its
// sources went stale) without changing workflow status. So verification is stored as a timestamp,
// `records.verified_at` (null = never verified), NOT a boolean mirror of `status` — a boolean would be a
// second copy of a fact `status` already determines, and carries no provenance (ADR-0077, Option 3).
//
// This module is the ONE owner of the derived read, so the record type exposes the raw `verifiedAt` and
// every consumer (the detail label, the needs-attention strip) asks the same question here rather than each
// re-deciding what "verified" means. Per ADR-0077 Consequences, a freshness window (`verified_at < now() -
// interval` counts as stale) is a SEPARATE policy call deferred to the record-framework work; until that
// expiry policy is set, "verified" means simply `verified_at IS NOT NULL`. Keeping the raw timestamp on the
// record is exactly what lets that window be added later with no schema or type change — a boolean never could.

/**
 * Whether a record's facts are verified. Derived read over the `verified_at` timestamp (ADR-0077): true when
 * the record has ever been verified. The freshness/expiry window is deferred policy (see the module note), so
 * this is currently a pure `verified_at IS NOT NULL` read.
 *
 * @param verifiedAt ISO-8601 timestamp the facts were last confirmed, or `undefined`/`null` = never verified.
 */
export function isVerified(verifiedAt: string | null | undefined): boolean {
  if (!verifiedAt) return false;
  return !Number.isNaN(Date.parse(verifiedAt));
}
