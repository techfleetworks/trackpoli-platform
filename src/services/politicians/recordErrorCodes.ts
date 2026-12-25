// The fixed §8.4 error-code vocabulary for the admin write path (ADR-0066 G6 / ADR-0069). The Phase 2 record
// framework defines ONE closed set of error codes that every database function raises, each mapped to a
// plain-language sentence server-side — "so the browser never sees a raw message" (ADR-0066 Decision 2,
// plan §8.4). This module is the single owner of that code set; the seams' `error` arm carries a `code` from
// here (not ad-hoc prose), and the feature layer owns the code → sentence table (recordErrorMessages.ts).
//
// These are the lifecycle / transition / write-path codes. They are DISTINCT from two other layers that stay
// where they are: per-field validation tokens (`"required"`, `"bad-url"`, …) are the field-level `invalid`
// arm, and `version_conflict` — though listed in §8.4 — is surfaced by the seams as its own result arm
// (ADR-0067 / recordVersion.ts), not through the generic `error` arm. It is kept in the vocabulary here so
// the one code → sentence table is complete for every surfacing path.

/** The codes as a value array — the SINGLE source of truth for the set. The `ErrorCode` type is derived from
 *  it (below), so the type and the runtime list can never drift: adding or removing a code here changes both.
 *  Also drives the completeness check (the sentence table covers every code) and the runtime guard. */
export const ERROR_CODES = [
  "version_conflict",
  "invalid_transition",
  "required_fields_missing",
  "must_tick_incomplete",
  "open_flags",
  "reason_required",
  "publish_blocked",
  "warning_not_acknowledged",
  "record_is_published",
  "record_is_cited",
  "source_retired",
  "manifesto_source_required",
  "restore_window_passed",
  "same_source",
  "unknown_field",
  "not_a_must_tick_field",
  "not_authorised",
  "not_found",
] as const;

/** The closed §8.4 error-code set. A save/transition that fails returns exactly one of these. Derived from
 *  `ERROR_CODES` so there is exactly one source of truth for the set (no hand-maintained type/array twins). */
export type ErrorCode = (typeof ERROR_CODES)[number];

/** Runtime guard for a loosely-typed value (a code read from an API body / the Phase 2 backend). The closed
 *  set is the single source of truth, so an unknown string is never shown as if it were a known failure. */
export function isErrorCode(value: string): value is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(value);
}
