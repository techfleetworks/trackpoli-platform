import type { AttentionKind } from "@/services/politicians/politicianOverview";

// Feature copy + IA structure for the admin politician detail shell (Epic 6 / ADMIN_BUILD_SPEC §4.3). Plain
// language (usability-ux-universal-design); copy lives in the feature layer, not in ui/ primitives or the
// service (features -> ui, features -> services; never the reverse). This slice is the SHELL: the grouped-IA
// navigation (Overview · Identity & career · Stances & record) plus the Overview, which is driven by data the
// list projection already carries. The per-section editors (Profile, Promises, Positions, Bills, Timeline,
// Channels), the Sources right-rail and the History log are later PRs, so every section here renders an honest
// "not yet available" state (§5 "unavailable, not blank") and the screen never offers an action it cannot run.

/** A section of the public profile, with the primary tab and sub-tab it sits under (§4.3 grouped IA). */
export interface SectionEntry {
  readonly key: string;
  readonly label: string;
  /** One-line description of what the section will hold, shown in its placeholder card. */
  readonly summary: string;
}

/** Identity & career sub-sections (§4.3). */
export const IDENTITY_SECTIONS: readonly SectionEntry[] = [
  { key: "profile", label: "Profile", summary: "Name, pronoun, office, party and the trust fields." },
  { key: "timeline", label: "Timeline", summary: "Dated, sourced career and party-change events." },
  { key: "channels", label: "Channels", summary: "Official contact and social channels, each verified." },
];

/** Stances & record sub-sections (§4.3). */
export const RECORD_SECTIONS: readonly SectionEntry[] = [
  { key: "promises", label: "Promises", summary: "Campaign and in-office promises, with status and sources." },
  { key: "positions", label: "Positions", summary: "Stated positions on issues, marked fact or opinion." },
  { key: "bills", label: "Bills", summary: "Laws and bills sponsored or voted on." },
];

export const POLITICIAN_DETAIL = {
  backToList: "Back to politicians",
  /** Accessible name for the whole detail region. */
  regionLabel: (name: string) => `${name} — record`,
  verified: "Verified",
  notVerified: "Not verified",
  published: "Published",
  notPublished: "Not published",
  lastChecked: "Last checked",
  unavailable: "Unavailable",
  tabs: {
    overview: "Overview",
    identity: "Identity & career",
    record: "Stances & record",
  },
  overview: {
    needsAttentionHeading: "Needs attention",
    nothingToAttend: "Nothing needs attention — this record is complete, sourced and verified.",
    /** Plain-language wording for each derived attention kind (the service returns the kind, not the copy). */
    attention: {
      source_problem: "A cited source needs attention (a conflict or a broken link).",
      no_sources: "No sources are attached yet. A record cannot be published without one.",
      needs_correction: "A reviewer has asked for corrections.",
      unverified: "The facts have not been verified yet.",
    } satisfies Record<Exclude<AttentionKind, "missing_fields">, string>,
    missingFields: (fields: readonly string[]) =>
      `Missing required ${fields.length === 1 ? "field" : "fields"}: ${fields.join(", ")}.`,
    readerFlagsHeading: "Reader flags",
    readerFlagsNote:
      "Items editorial flagged as “worth checking” for readers appear here — published for readers, not a task for you. None yet: they arrive with the timeline and per-claim records.",
    sectionsHeading: "Sections",
  },
  /** Shown in every section placeholder until that section's editor ships (later PRs). */
  sectionNotYetAvailable: "Not yet available — this section's editor arrives in a later update.",
} as const;
