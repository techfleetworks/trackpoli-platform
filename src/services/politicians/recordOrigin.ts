// Value-origin vocabulary for the admin record projection (ADR-0066 G5 / ADR-0068). The Phase 2 record
// framework reserves an `origin` on EVERY stored value and citation (key design rule 9): how the value got
// there — entered by an admin, proposed by AI-populate, or brought in by a bulk import. Reserving the
// three-value enum now (not a single ai/not-ai boolean) means the import phase (Phase 6) and the AI phase
// (Phase 7) add no schema or type change — an imported value is simply `origin: "imported"`.
//
// This module is the ONE owner of the enum and its default, so the record type, the editor draft meta, and
// the UI all read the same vocabulary rather than each re-deciding what counts as "AI". A boolean could only
// ever say ai / not-ai and could never express "imported"; the enum is why rule 9 reserves origin rather than
// a flag. The AI-populate provenance map (`AiPopulatedMap` in aiPopulate.ts) is a distinct, richer structure
// (it also carries the AI source per field); an entry there corresponds to `origin: "ai"` on the saved value.

/** Where a stored value or citation came from. The reserved three-value provenance (plan rule 9). */
export type ValueOrigin = "admin" | "ai" | "imported";

/** The origins, in a stable order (admin first, the default). The single source of truth for the set. */
export const ORIGINS: readonly ValueOrigin[] = ["admin", "ai", "imported"];

/** A value with no explicit provenance is a human-entered admin value. */
export const DEFAULT_ORIGIN: ValueOrigin = "admin";

/** Whether a value was proposed by AI-populate — what the ✦ AI-populated badge reads (§4.11 / 6.4.2). */
export function isAiOrigin(origin: ValueOrigin): boolean {
  return origin === "ai";
}

/** Runtime guard for loosely-typed callers (a value read from a CSV/AI backend or an API body). */
export function isValueOrigin(value: string): value is ValueOrigin {
  return (ORIGINS as readonly string[]).includes(value);
}
