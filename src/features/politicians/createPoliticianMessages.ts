import type { PoliticianLevel, Pronoun } from "@/services/politicians/politicianTypes";

// Feature copy for the Create politician form (Epic 6 / ADMIN_BUILD_SPEC §4.2). Plain language
// (usability-ux-universal-design); copy lives in the feature layer, never in ui/ primitives or the service.
// The form collects the §4.2 required set only (full name, office, level + location, pronoun, primary source);
// AI-populate and CSV import fill the rest and ship in their own PRs, so nothing here promises them yet.

export const PRONOUN_OPTIONS: readonly { value: Pronoun; label: string }[] = [
  // they/them is first because it is the default and is never inferred (CLAUDE.md / §2).
  { value: "they_them", label: "they / them" },
  { value: "she_her", label: "she / her" },
  { value: "he_him", label: "he / him" },
];

export const LEVEL_OPTIONS: readonly { value: PoliticianLevel; label: string }[] = [
  { value: "federal", label: "Federal" },
  { value: "state", label: "State" },
  { value: "lga", label: "Local Government Area (LGA)" },
];

export const CREATE_POLITICIAN = {
  title: "Add a politician",
  subtitle: "Create a draft record. You can add the rest of the detail after it is saved.",
  backToList: "Back to politicians",
  fields: {
    fullName: { label: "Full name", placeholder: "e.g. Amara Okonkwo" },
    office: { label: "Office held or sought", placeholder: "e.g. Senator, Anambra Central" },
    level: { label: "Level of office" },
    constituency: { label: "Constituency or seat", placeholder: "e.g. Anambra Central" },
    state: { label: "State", placeholder: "e.g. Anambra" },
    lga: { label: "Local Government Area", placeholder: "e.g. Nsukka" },
    pronoun: {
      label: "Pronoun",
      hint: "Set from the person's own or official usage — never guessed. Defaults to they/them.",
    },
    primarySource: {
      label: "Primary source (URL)",
      placeholder: "https://…",
      hint: "A citable page for this record. A record cannot be published without a dated source.",
    },
  },
  submit: "Save as draft",
  pending: "Checking…",
  cancel: "Cancel",
  /** Shown if the (future) write path fails or throws — the form never hangs silently. */
  error: "Something went wrong and the draft could not be processed. Please try again.",
  // The create form validates and de-duplicates for real; persistence is the Phase 2 data write path, so the
  // success state says so plainly rather than claim a save that did not happen (skeptical-audit).
  pendingWritePath: {
    heading: "Draft validated — not saved yet",
    body:
      "This record passed validation and the duplicate check. Saving it to the database is the next step: the write path lands in Phase 2, and this form will persist the draft then with no further change here.",
  },
  duplicate: {
    heading: "Possible duplicate found",
    body: "One or more existing records look like this one. Open the existing record, or create this one anyway if it is genuinely different.",
    openExisting: "Open existing",
    createAnyway: "Create anyway",
    confidence: {
      exact: "Exact match",
      strong: "Strong match",
      possible: "Possible match",
    } satisfies Record<"exact" | "strong" | "possible", string>,
  },
} as const;
