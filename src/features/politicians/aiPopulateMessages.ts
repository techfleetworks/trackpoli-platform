import type { AiPopulatableField } from "@/services/politicians/aiPopulate";

// Copy for the AI-populate dialog (§4.11, Figma P24/PD16). Kept out of the component so the governance wording
// — draft-only, sourced, never published, pronoun excluded — reads as one careful voice (usability-ux). The
// field labels are local so the dialog does not couple to the profile editor's copy.

export const AI_POPULATE = {
  trigger: "AI-populate",
  title: "AI-populate this record",
  description:
    "AI fills the descriptive fields you choose, as a DRAFT only. Every AI-populated value is marked with the ✦ AI-populated badge and the source it came from, and the record goes to review — it is never published without a human check.",
  fieldsHeading: "Fields to populate",
  excludedHeading: "AI never fills these",
  currentValue: (v: string) => (v.trim() === "" ? "currently empty" : `currently: ${v}`),
  alreadyPopulated: "already AI-populated",
  cancel: "Cancel",
  populate: "Populate with AI",
  result: {
    pending:
      "AI population isn't wired yet — it runs on the Phase 2 backend, so nothing was generated or saved and this record is unchanged. When it lands, the fields you chose will be filled as drafts, each marked ✦ AI-populated with its source, and the record will enter review — never published directly.",
    noneSelected: "Choose at least one field to populate.",
    errorPrefix: "That request was refused: ",
  },
} as const;

export const AI_FIELD_LABELS: Readonly<Record<AiPopulatableField, string>> = {
  office: "Office",
  constituency: "Constituency",
  state: "State",
  lga: "Local Government Area",
  shortBio: "Short bio",
};
