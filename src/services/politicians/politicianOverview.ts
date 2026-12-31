import type { PoliticianRecord } from "./politicianTypes";
import { isVerified } from "./recordVerification";

// Overview derivation for the admin politician detail screen (§4.3). Pure (no React, no DOM — services
// AGENTS.md), so it is unit-testable in Node and the detail component stays presentation-only. It answers one
// domain question: "what on this record needs an editor's attention?" — distinct from the editorial *reader
// flags* the spec insists are shown "separately and calmly" (those are per-claim/timeline data owned by later
// services, not derivable from the list projection, so they are NOT produced here). Copy is NOT built here:
// this returns the KIND (and any data, e.g. which fields are missing) and the feature layer owns the wording
// (dependency points features -> services; copy is a UX concern, ADMIN_BUILD_SPEC §5 plain-language).

/** A fixable condition on a record that the Overview surfaces in its needs-attention strip. */
export type AttentionKind =
  | "source_problem"
  | "no_sources"
  | "missing_fields"
  | "needs_correction"
  | "unverified";

export interface AttentionItem {
  readonly kind: AttentionKind;
  /** Present only for `missing_fields`: the required fields still absent (for the component to name). */
  readonly fields?: readonly string[];
}

/**
 * Derive the needs-attention items for one record, most actionable first. Pure and non-mutating. Rules:
 * - a source conflict/broken link (`hasSourceProblem`) — the sharpest signal, shown first;
 * - no cited sources at all (`sourceCount === 0`) — publish is blocked without one (§5 source-tracing);
 * - required fields still missing (`missingFields`) — carries the field names for the component;
 * - a reviewer has asked for corrections (`status === "needs_correction"`);
 * - facts not yet verified (`!verified`) — EXCEPT a `rejected` record, which is parked, not in the
 *   verify path, so flagging it "unverified" would be noise rather than a task.
 * A fully published, fully sourced, verified record returns `[]` (nothing needs attention).
 */
export function deriveNeedsAttention(record: PoliticianRecord): AttentionItem[] {
  const items: AttentionItem[] = [];

  if (record.hasSourceProblem) items.push({ kind: "source_problem" });
  if (record.sourceCount === 0) items.push({ kind: "no_sources" });
  if (record.missingFields.length > 0) {
    items.push({ kind: "missing_fields", fields: record.missingFields });
  }
  if (record.status === "needs_correction") items.push({ kind: "needs_correction" });
  if (!isVerified(record.verifiedAt) && record.status !== "rejected") items.push({ kind: "unverified" });

  return items;
}
