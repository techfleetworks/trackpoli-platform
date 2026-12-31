import type { PoliticianRecord } from "./politicianTypes";

// AI-assisted draft population seam (Epic 6 / ADMIN_BUILD_SPEC §4.11, acceptance 6.4). This is GOVERNANCE, not
// an LLM client. It owns three things and defers the rest to Phase 2:
//   1. WHICH fields AI may populate (a conservative allowlist — never the identity or the pronoun).
//   2. The field→source provenance map (the §2 `ai_populated jsonb`), so every AI-populated field shows WHERE
//      it came from (acceptance 6.4: "AI-populated fields + their source are visible").
//   3. The three non-negotiables: AI-populated values are DRAFTS only, each carries a visible SOURCE, and
//      nothing is ever auto-published (§1, §4.11).
// The actual model call AND the persistence are the Phase 2 write path. `requestAiPopulation` validates the
// request and returns `write-path-pending` WITHOUT calling a model or writing anything — it never invents a
// value here (§5 "stored and shown as 'unavailable' — never invented"). `applyAiPopulation` is the pure merge
// the Phase 2 backend reuses to fold model proposals into a draft under the same rules, so the governance lives
// in one tested place rather than in the eventual backend. Pure (no React/DOM/Node I/O); types live beside it.

/**
 * The fields AI may populate — a conservative allowlist, and a §8 governance decision recorded in ADR-0062.
 * These are the descriptive profile fields. Deliberately EXCLUDED: `fullName` (the record's identity is
 * asserted by an administrator, never generated), `pronoun` (set from the subject's own/official usage, never
 * inferred — §5/CLAUDE.md), and every workflow/trust field (status, verified, published, last_checked — those
 * are human verification acts, not generated data).
 */
export type AiPopulatableField = "office" | "constituency" | "state" | "lga" | "shortBio";

export const AI_POPULATABLE_FIELDS: readonly AiPopulatableField[] = [
  "office",
  "constituency",
  "state",
  "lga",
  "shortBio",
];

/** Fields AI must never populate, each with the reason — surfaced in the dialog so the exclusion is explained,
 *  not silent. The keys are the excluded field names; enforcement is structural (they are not in the allowlist
 *  type), this is the human-facing rationale. */
export const AI_EXCLUDED_FIELDS: Readonly<Record<"fullName" | "pronoun", string>> = {
  fullName: "The record's identity is asserted by an administrator, never generated.",
  pronoun: "A pronoun is set from the subject's own or official usage — it is never inferred.",
};

/** One field value an AI backend proposes, WITH the source it was drawn from. A proposal without a source is
 *  not usable (an AI-populated field must show its source), and an empty value is never stored (§5). */
export interface AiFieldProposal {
  readonly field: AiPopulatableField;
  readonly value: string;
  readonly sourceId: string;
  readonly sourceLabel: string;
}

/** The `ai_populated` jsonb (§2): each populated field → the source it came from (and when). This is what the
 *  `✦ AI-populated` badge reads to show the provenance per field. */
export type AiPopulatedMap = Readonly<
  Partial<Record<AiPopulatableField, { readonly sourceId: string; readonly sourceLabel: string; readonly populatedAt?: string }>>
>;

/** Whether `field` is one AI is allowed to populate. A runtime guard for loosely-typed callers (e.g. a value
 *  read from the CSV/AI backend) — the allowlist is the single source of truth. */
export function isAiPopulatableField(field: string): field is AiPopulatableField {
  return (AI_POPULATABLE_FIELDS as readonly string[]).includes(field);
}

/** Whether a field currently carries AI-populated provenance. */
export function isAiPopulated(map: AiPopulatedMap, field: AiPopulatableField): boolean {
  return map[field] !== undefined;
}

/** The fields marked AI-populated in a provenance map, in allowlist order. */
export function aiPopulatedFieldList(map: AiPopulatedMap): AiPopulatableField[] {
  return AI_POPULATABLE_FIELDS.filter((f) => map[f] !== undefined);
}

export interface ApplyAiPopulationResult {
  /** The field values that would be written into the draft (only the applied fields). */
  readonly values: Readonly<Partial<Record<AiPopulatableField, string>>>;
  /** The provenance to merge into `ai_populated` for the applied fields. */
  readonly aiPopulated: AiPopulatedMap;
  /** Proposals that were NOT applied, with the reason (so the UI can explain why). */
  readonly skipped: readonly { readonly field: string; readonly reason: string }[];
}

/**
 * Fold AI proposals into a draft, for the SELECTED fields only. Pure and non-mutating. A proposal is SKIPPED
 * (never applied) when its field is not AI-populatable, was not selected, has an empty value, or has no source —
 * because an AI-populated field must carry a visible source and an invented blank is never stored (§5). The
 * result sets only the applied fields and records their provenance; it NEVER sets a status or a published flag,
 * so the caller keeps the record a draft (nothing here can publish). The Phase 2 backend reuses this exact
 * merge, so the governance is enforced in one place.
 */
export function applyAiPopulation(
  proposals: readonly AiFieldProposal[],
  selected: readonly AiPopulatableField[],
): ApplyAiPopulationResult {
  const values: Partial<Record<AiPopulatableField, string>> = {};
  const aiPopulated: Record<string, { sourceId: string; sourceLabel: string; populatedAt?: string }> = {};
  const skipped: { field: string; reason: string }[] = [];
  const selectedSet = new Set<string>(selected);

  for (const proposal of proposals) {
    if (!isAiPopulatableField(proposal.field)) {
      skipped.push({ field: proposal.field, reason: "not a field AI may populate" });
      continue;
    }
    if (!selectedSet.has(proposal.field)) {
      skipped.push({ field: proposal.field, reason: "not selected for population" });
      continue;
    }
    if (proposal.value.trim() === "") {
      skipped.push({ field: proposal.field, reason: "no value proposed (a blank is never stored)" });
      continue;
    }
    if (proposal.sourceId.trim() === "" || proposal.sourceLabel.trim() === "") {
      skipped.push({ field: proposal.field, reason: "no source (an AI-populated field must cite its source)" });
      continue;
    }
    values[proposal.field] = proposal.value;
    aiPopulated[proposal.field] = { sourceId: proposal.sourceId, sourceLabel: proposal.sourceLabel };
  }
  return { values, aiPopulated, skipped };
}

export type AiPopulateResult =
  | { readonly status: "write-path-pending"; readonly fields: readonly AiPopulatableField[] }
  | { readonly status: "none-selected" }
  | { readonly status: "error"; readonly message: string };

/**
 * Request AI population of the selected fields for a record. Async from day one so the Phase 2 implementation
 * (which calls the model, attaches a source per field, and writes the draft + `ai_populated` map, re-entering
 * the record into review) replaces this body behind the same signature with no caller change. Today it only
 * VALIDATES the request — the selection is non-empty and every field is on the allowlist — and returns
 * `write-path-pending`. It calls NO model and writes NOTHING, so the record is unchanged and no value is
 * invented. `none-selected` and `error` complete the contract.
 */
export async function requestAiPopulation(
  record: PoliticianRecord,
  selected: readonly AiPopulatableField[],
): Promise<AiPopulateResult> {
  void record; // the Phase 2 body uses the record (its id + existing fields) to prompt the model.
  if (selected.length === 0) return { status: "none-selected" };
  const notAllowed = selected.filter((f) => !isAiPopulatableField(f));
  if (notAllowed.length > 0) {
    return { status: "error", message: `AI may not populate: ${notAllowed.join(", ")}.` };
  }
  // The model call and the draft write are the Phase 2 path. Nothing is generated or saved here.
  return { status: "write-path-pending", fields: selected };
}
