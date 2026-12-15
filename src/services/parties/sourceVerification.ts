// Pure domain helpers for the Sources & verification manager (Epic 1.5, ADR-0052). These encode the two
// editorial rules that must hold no matter which screen calls them, so they live in the service (one
// writer) and are unit-tested, not re-implemented per component:
//
//  1. Verifying a source is an append-to-state, not a free edit: it stamps `lastVerifiedDate` and moves the
//     status to "official". Nothing else about the source changes.
//  2. Correction history is APPEND-ONLY. A correction is never edited or removed (the audit trail is
//     tamper-evident, matching compliance-data-lifecycle's audit-log rule); `appendCorrection` returns a NEW
//     source with one entry added and the prior history preserved in order.
//
// Both helpers are pure and immutable (return a new `SourceRecord`, never mutate the input), so a caller
// cannot accidentally drop or reorder the trail.

import type { CorrectionEntry, SourceRecord } from "./adminPartyTypes";

/** A monotonic-ish id for a new correction; crypto.randomUUID where available, else a timestamped id. */
function newCorrectionId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `corr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Record that an editor verified the source against its claim: stamp `lastVerifiedDate` (ISO `now`) and
 * set the status to "official". Returns a NEW source; the input is untouched.
 */
export function applyVerification(source: SourceRecord, now: Date = new Date()): SourceRecord {
  return { ...source, status: "official", lastVerifiedDate: now.toISOString() };
}

/**
 * Append a correction to the source's audit trail. The prior history is preserved in order and a new
 * entry is added at the end; the input source is never mutated. `note` is required; `by` is who recorded
 * it, or null when unattributed.
 */
export function appendCorrection(
  source: SourceRecord,
  input: { note: string; by?: string | null },
  now: Date = new Date(),
): SourceRecord {
  const entry: CorrectionEntry = {
    id: newCorrectionId(),
    at: now.toISOString(),
    note: input.note.trim(),
    by: input.by ?? null,
  };
  return { ...source, correctionHistory: [...source.correctionHistory, entry] };
}
