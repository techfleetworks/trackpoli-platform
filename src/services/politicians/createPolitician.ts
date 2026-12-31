import { isHttpUrl } from "@/lib/urlSafety";
import { findLikelyDuplicates, type DuplicateMatch } from "./duplicateDetection";
import { listPoliticians } from "./listPoliticians";
import type { PoliticianLevel, Pronoun } from "./politicianTypes";
import type { ErrorCode } from "./recordErrorCodes";

// The create-politician write seam + its validation (§4.2, acceptance 6.2). Pure validation (unit-testable in
// Node) plus the single async entry point the form calls to create a draft. Like the read seam (ADR-0052,
// fixtures-now / Supabase-later behind one signature), this is the WRITE seam: its signature is the contract
// the UI depends on, and the Supabase-backed implementation lands with the Phase 2 data write path WITHOUT a UI
// change. Until then `createPoliticianDraft` validates and runs the authoritative duplicate guard, but does NOT
// persist — it returns `write-path-pending` so the screen can say so honestly rather than fake a save
// (skeptical-audit: never claim an effect that did not happen). The duplicate guard also lives here, not only
// in the UI, so a caller cannot skip it (defense in depth, enterprise-architecture-standards).

/** The fields the create form collects (§4.2 required set; the rest are AI-populate/CSV later). */
export interface CreatePoliticianInput {
  readonly fullName: string;
  readonly office: string;
  readonly level: PoliticianLevel;
  readonly constituency: string;
  readonly state: string;
  /** Required only for `lga`-level records (§2). */
  readonly lga?: string;
  /** Defaults to they/them; never inferred (CLAUDE.md / §2). */
  readonly pronoun: Pronoun;
  /** A dated, citable primary source URL — every record needs one before publish (§5 source-tracing). */
  readonly primarySourceUrl: string;
}

/** Per-field validation errors, keyed by the field that failed. Empty object = valid. */
export type CreateFieldErrors = Partial<Record<keyof CreatePoliticianInput, string>>;

/**
 * Result of attempting to create a draft. A discriminated union so every outcome is handled explicitly.
 * The `error` arm is part of the seam's contract from day one even though today's fixtures body cannot fail:
 * when the Phase 2 Supabase implementation replaces the body, a write/network failure returns `error` and the
 * caller already handles it — so the swap needs no caller change ("every failure recovers, retries or reports"
 * — services AGENTS.md). It carries a closed §8.4 `ErrorCode` (ADR-0066 G6 / ADR-0069) — not ad-hoc prose —
 * that the feature layer maps to a sentence; a create/write failure is `not_authorised`, `required_fields_missing`,
 * or `not_found` from the `create_*` family. The `duplicate` arm stays its OWN arm (like `version_conflict`),
 * not an `error` code, because it carries the matched records the compare panel needs. The form also catches a
 * thrown rejection as a backstop, shown as a neutral sentence (never coerced into a specific code).
 */
export type CreateResult =
  | { readonly status: "invalid"; readonly errors: CreateFieldErrors }
  | { readonly status: "duplicate"; readonly matches: readonly DuplicateMatch[] }
  | { readonly status: "write-path-pending"; readonly input: CreatePoliticianInput }
  | { readonly status: "error"; readonly code: ErrorCode };

/**
 * Validate the create input. Pure and non-mutating. Required: full_name, office, level, constituency, state,
 * a primary source URL (http/https), and — for `lga`-level records only — the LGA. Pronoun is always present
 * (the form defaults it to they/them). Returns an errors object; empty means valid.
 */
export function validateCreateInput(input: CreatePoliticianInput): CreateFieldErrors {
  const errors: CreateFieldErrors = {};
  if (input.fullName.trim() === "") errors.fullName = "Enter the politician's full name.";
  if (input.office.trim() === "") errors.office = "Enter the office held or sought.";
  if (input.constituency.trim() === "") errors.constituency = "Enter the constituency or seat.";
  if (input.state.trim() === "") errors.state = "Enter the state.";
  if (input.level === "lga" && (input.lga ?? "").trim() === "") {
    errors.lga = "Enter the Local Government Area for an LGA-level office.";
  }
  if (input.primarySourceUrl.trim() === "") {
    errors.primarySourceUrl = "Add a primary source — a record cannot be published without one.";
  } else if (!isHttpUrl(input.primarySourceUrl)) {
    errors.primarySourceUrl = "Enter a valid source URL starting with http:// or https://.";
  }
  return errors;
}

/**
 * Attempt to create a draft politician. Validates, then (unless `force` is set after the editor chose "Create
 * anyway") runs the authoritative duplicate guard against the current projection. On a clean pass it returns
 * `write-path-pending`: the input is validated and de-duplicated, but persistence is the Phase 2 data write
 * path, so nothing is saved yet. Async so the Supabase-backed implementation can replace this body behind the
 * same signature with no caller change.
 */
export async function createPoliticianDraft(
  input: CreatePoliticianInput,
  opts: { readonly force?: boolean } = {},
): Promise<CreateResult> {
  const errors = validateCreateInput(input);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  if (!opts.force) {
    const matches = findLikelyDuplicates(
      { fullName: input.fullName, office: input.office, constituency: input.constituency },
      listPoliticians(),
    ).filter((m) => m.confidence === "exact" || m.confidence === "strong");
    if (matches.length > 0) return { status: "duplicate", matches };
  }

  // Validated and de-duplicated. Persistence is deferred to the Phase 2 write path (ADR-0054).
  return { status: "write-path-pending", input };
}
