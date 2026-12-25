import type { ProfileFieldKey } from "@/services/politicians/profileEditor";

// Feature copy for the Profile editor (Epic 6 / ADMIN_BUILD_SPEC §4.4). Plain language
// (usability-ux-universal-design); copy lives in the feature layer, never in ui/ primitives or the service.
// This is the first editable surface; the labels/hints here set the voice the other claim editors reuse.

export const PROFILE_FIELDS: Readonly<
  Record<ProfileFieldKey, { label: string; hint?: string; placeholder?: string; multiline?: boolean }>
> = {
  fullName: { label: "Full name", placeholder: "e.g. Amara Okonkwo" },
  office: { label: "Office held or sought", placeholder: "e.g. Senator, Anambra Central" },
  constituency: { label: "Constituency or seat", placeholder: "e.g. Anambra Central" },
  state: { label: "State", placeholder: "e.g. Anambra" },
  lga: { label: "Local Government Area", placeholder: "e.g. Nsukka" },
  shortBio: {
    label: "Short bio",
    placeholder: "One or two plain-language sentences. Leave blank and mark unavailable if there is no sourced bio yet.",
    multiline: true,
  },
};

export const PROFILE_EDITOR = {
  heading: "Profile",
  description: "The identity fields the public profile shows. Set each from a source; mark a last-checked date as you verify.",
  pronoun: {
    label: "Pronoun",
    hint: "Set from the person's own or official usage — never guessed. Defaults to they/them.",
  },
  lastChecked: {
    label: "Last checked",
    hint: "The date you last confirmed this field against a source.",
  },
  markUnavailable: {
    label: "Mark unavailable",
    hint: "Use when there is genuinely no value yet. It publishes as “unavailable”, never as a blank or a guess.",
  },
  aiPopulatedBadge: "✦ AI-populated",
  aiPopulatedNote:
    "Some fields on this record were AI-populated. AI-populated values are drafts only and are never published without a human check (§4.11). Per-field badges arrive with the full record.",
  errorRequired: "This field is required and cannot be left blank.",
  notReadyHint: "Blank and not marked unavailable — fill it in or mark it unavailable before publishing.",
  save: "Save changes",
  pending: "Saving…",
  cancel: "Cancel",
  error: "Something went wrong and the changes could not be processed. Please try again.",
  versionConflict: {
    heading: "Someone else changed this record",
    body: "Another editor saved changes while you were editing. Nothing you entered has been saved, and nothing of theirs has been overwritten. The side-by-side review to compare and merge the two versions is built with the Phase 2 write path.",
  },
  pendingWritePath: {
    heading: "Changes validated — not saved yet",
    body: "These edits passed validation. Saving them to the database is the next step: it re-enters the record into review (verify, then publish are separate human steps). That write path is built in Phase 2.",
  },
} as const;
