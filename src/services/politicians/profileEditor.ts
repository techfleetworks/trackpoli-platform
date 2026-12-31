// Profile editor seam (Epic 6 / ADMIN_BUILD_SPEC §4.4). Pure validation (no React/DOM/Node) plus the single
// async entry point the Profile editor calls. Like the create seam (ADR-0054) and the read seam (ADR-0052),
// the SIGNATURE is the contract: today it validates and returns a draft change-set WITHOUT persisting, and the
// Phase 2 Supabase implementation replaces the body behind the same signature with no caller change. This is
// the first editable surface, so it fixes the pattern the other claim editors (promises, positions, timeline,
// channels) reuse: a flat value per field plus a per-field trust record (last-checked date, "unavailable", the
// AI-populated marker), the two cross-cutting rules enforced here (pronoun is always set and never inferred —
// §5/CLAUDE.md; "unavailable, not blank" — §5), and an honest "not saved yet" result. Types live beside the
// service (services AGENTS.md); the UI depends down onto this, never up.

import type { Pronoun, PoliticianLevel, PoliticianRecord } from "./politicianTypes";
import type { ValueOrigin } from "./recordOrigin";
import type { ErrorCode } from "./recordErrorCodes";
import {
  hasVersionConflict,
  nextVersion,
  versionConflict,
  type RecordVersion,
  type VersionConflict,
} from "./recordVersion";

/** The editable profile fields. Party is edited through the change-party flow (§6a), not here, so it is not
 *  in this set; photo upload is its own surface. These are the identity + bio fields §4.4 governs. */
export type ProfileFieldKey =
  | "fullName"
  | "office"
  | "constituency"
  | "state"
  | "lga"
  | "shortBio";

/**
 * Per-field trust metadata (§2 trust layer, §4.4). `lastCheckedAt` is the per-field "last verified" date;
 * `isUnavailable` marks a field that is deliberately empty so it publishes as "unavailable" rather than blank
 * (§5 "unavailable, not blank"); `origin` is the value's provenance (plan rule 9) — `origin === "ai"` drives
 * the ✦ badge (§4.11 / 6.4.2). All optional: a field with no metadata is an ordinary, not-yet-checked value
 * whose origin defaults to `admin` (human-entered).
 */
export interface FieldMeta {
  readonly lastCheckedAt?: string;
  readonly isUnavailable?: boolean;
  readonly origin?: ValueOrigin;
}

/** The draft the editor submits: the pronoun (always one of three, never empty — never inferred, §5), the text
 *  values, and the per-field trust metadata. `level` is carried (not editable here) because it decides whether
 *  `lga` is required. */
export interface ProfileDraftInput {
  readonly pronoun: Pronoun;
  readonly level: PoliticianLevel;
  readonly values: Readonly<Record<ProfileFieldKey, string>>;
  readonly meta: Readonly<Partial<Record<ProfileFieldKey, FieldMeta>>>;
}

export type ProfileFieldErrors = Partial<Record<ProfileFieldKey, string>>;

/** Result of attempting to save a profile draft. A discriminated union so every outcome is handled explicitly.
 *  The `error` arm is part of the contract from day one though today's body cannot fail: when the Phase 2
 *  Supabase write replaces the body, a write/transition failure returns `error` with a FIXED §8.4 `code`
 *  (ADR-0069), which the UI maps to a sentence — the caller already handles it, so the swap needs no caller
 *  change ("every failure recovers, retries or reports" — services AGENTS.md). The code is from the closed
 *  set, not a raw string, so the browser never shows an unmapped message. */
export type SaveProfileResult =
  | { readonly status: "invalid"; readonly errors: ProfileFieldErrors }
  | VersionConflict
  | {
      readonly status: "write-path-pending";
      readonly input: ProfileDraftInput;
      /** The version this save was made against (the version the screen read). */
      readonly baseVersion: RecordVersion;
      /** The version a successful write will store (baseVersion + 1). */
      readonly nextVersion: RecordVersion;
    }
  | { readonly status: "error"; readonly code: ErrorCode };

/** Required identity fields — these structurally identify the record, so they can never be "unavailable" and
 *  the editor does not offer that control for them. `lga` is required only for an LGA-level office. */
const REQUIRED_FIELDS: readonly ProfileFieldKey[] = ["fullName", "office", "constituency", "state"];

/** Optional fields that MAY be marked unavailable instead of filled (§5). A blank optional field is allowed in
 *  a draft; the "unavailable" mark is what lets it publish without inventing a value. */
export const OPTIONAL_FIELDS: readonly ProfileFieldKey[] = ["shortBio"];

/**
 * The editable fields, in display order, for a given level — the SINGLE owner of "which fields at which level"
 * (`lga` only at LGA level), so the editor cannot show a field the validator would not check. The UI imports
 * this rather than re-deriving the level rule, keeping it in one place (same rule as `validateProfileDraft`).
 */
export function profileFieldOrder(level: PoliticianLevel): readonly ProfileFieldKey[] {
  const fields: ProfileFieldKey[] = ["fullName", "office", "constituency", "state"];
  if (level === "lga") fields.push("lga");
  fields.push("shortBio");
  return fields;
}

/**
 * Validate a profile draft. Pure and non-mutating. A required identity field that is empty is an error (these
 * cannot be marked unavailable). `lga` is required only at LGA level. Optional fields are never errors here:
 * empty is allowed, and "unavailable" is a stored mark, not a validation failure. Pronoun is typed to the three
 * valid values, so there is nothing to validate — it can never be empty or inferred.
 */
export function validateProfileDraft(input: ProfileDraftInput): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const required = [...REQUIRED_FIELDS, ...(input.level === "lga" ? (["lga"] as const) : [])];
  for (const key of required) {
    if (input.values[key].trim() === "") {
      errors[key] = "required";
    }
  }
  return errors;
}

/**
 * A field is "publish-ready" when it has a value OR is explicitly marked unavailable (§5 "unavailable, not
 * blank"). Pure helper the UI uses to flag optional fields that are blank-and-not-marked (a soft warning, not a
 * save blocker) so an editor does not silently leave a hole that would publish blank. Required fields are
 * covered by validation instead.
 */
export function isPublishReady(key: ProfileFieldKey, input: ProfileDraftInput): boolean {
  if (input.values[key].trim() !== "") return true;
  return input.meta[key]?.isUnavailable === true;
}

/**
 * Save a profile draft. Async from day one so the Phase 2 DB implementation changes no call site. Validates,
 * applies the optimistic-locking rule, and on a clean pass returns `write-path-pending` WITHOUT persisting —
 * saving the change-set to Supabase (which re-enters the record into awaiting_review per §1) is the Phase 2
 * write path. It never claims a save occurred.
 *
 * `baseVersion` is the version the screen read (`record.version`). `latestVersion` is what the store holds
 * now; it defaults to `baseVersion`, so a single-editor flow never conflicts. The Phase 2 body fetches the
 * real latest and passes it here — a mismatch returns `version_conflict` (ADR-0067, the §8.4 code) and
 * nothing is overwritten. Only the fetch + write is deferred; the stale-save rule is enforced now.
 */
export async function saveProfileDraft(
  input: ProfileDraftInput,
  baseVersion: RecordVersion,
  latestVersion: RecordVersion = baseVersion,
): Promise<SaveProfileResult> {
  const errors = validateProfileDraft(input);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }
  if (hasVersionConflict(baseVersion, latestVersion)) {
    return versionConflict(baseVersion, latestVersion);
  }
  // Validated and not stale. Persistence (write the change-set at version nextVersion, re-enter
  // awaiting_review, write audit_log) is the Phase 2 write path.
  return { status: "write-path-pending", input, baseVersion, nextVersion: nextVersion(baseVersion) };
}

/** Seed an editable draft from the record the detail page resolved. The list projection carries the identity
 *  fields and a record-level `origin` rollup (the per-field origin map arrives with the full record
 *  in Phase 2), and does not carry `shortBio`, so bio seeds empty. Pure; builds a fresh object. */
export function draftFromRecord(record: PoliticianRecord): ProfileDraftInput {
  return {
    pronoun: record.pronoun,
    level: record.level,
    values: {
      fullName: record.fullName,
      office: record.office,
      constituency: record.constituency,
      state: record.state,
      lga: record.lga ?? "",
      shortBio: "",
    },
    meta: {
      fullName: record.lastCheckedAt ? { lastCheckedAt: record.lastCheckedAt } : {},
    },
  };
}
