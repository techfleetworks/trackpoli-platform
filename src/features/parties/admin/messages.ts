// Feature copy for the admin Party Directory + Add/Edit Party (Epic 1.5). Plain language
// (usability-ux-universal-design), kept out of the ui/ primitives (the dependency points features -> ui,
// never the reverse). Placeholder strings are first-class: a missing value is shown as an explicit,
// labelled state ("Not publicly documented", "Awaiting import"), never as a blank cell.

export const PARTY_LIST = {
  title: "Parties",
  add: "Add party",
  searchLabel: "Search parties",
  searchPlaceholder: "Search by name or abbreviation",
  filters: {
    registrationLabel: "Registration",
    levelLabel: "Level",
    sourceLabel: "Source status",
    sortLabel: "Sort by",
    all: "All",
  },
  sort: {
    recent: "Recently updated",
    name: "Name (A–Z)",
    completeness: "Data completeness",
  },
  columns: {
    party: "Party",
    level: "Level",
    registration: "Registration",
    source: "Source status",
    completeness: "Data completeness",
    updated: "Last updated",
    actions: "Actions",
  },
  loading: "Loading parties…",
  error: {
    title: "Couldn't load parties",
    body: "Something went wrong on our side. Your data is safe. Try again in a moment.",
    retry: "Try again",
  },
  empty: {
    title: "No parties yet",
    body: "Add the first party to start building the register.",
  },
  noResults: {
    title: "No parties match these filters",
    body: "Try a different search, or clear the filters.",
    clear: "Clear filters",
  },
  count: (shown: number, total: number) => `Showing ${shown} of ${total}`,
  rowMenu: {
    label: (name: string) => `Actions for ${name}`,
    edit: "Edit party",
    viewPublic: "View public profile",
  },
  completenessLabel: (pct: number) => `${pct}% complete`,
} as const;

// Shown in place of an empty value, so the reason a field is blank is always explicit.
export const PLACEHOLDER = {
  notRecorded: "Not recorded",
  notPublished: "Not published",
  notPubliclyDocumented: "Not publicly documented",
  awaitingImport: "Awaiting import",
  none: "None",
} as const;

export const PARTY_FORM = {
  newTitle: "Add party",
  editTitle: (name: string) => `Edit ${name}`,
  backToList: "Parties",
  // The persistence seam is not wired yet (ADR-0038); the form is honest about it so a reviewer is not
  // misled into thinking a save hit a database.
  draftNotice:
    "Saving validates and previews the record. Party data is imported from INEC later, so this does not persist yet.",
  sections: {
    identity: "Identity",
    registration: "Registration",
    ideology: "Ideology & platform",
    leadership: "Leadership",
    structure: "Structure",
    electoral: "Electoral record",
    coalitions: "Coalitions",
    sources: "Sources",
  },
  selfDescribed: "Party self-described — not TrackPoli's assessment.",
  save: { create: "Save party", update: "Save changes", pending: "Saving…" },
  cancel: "Cancel",
  savedCreate: (name: string) => `${name} saved as a draft.`,
  savedUpdate: (name: string) => `Changes to ${name} saved.`,
  formError: "Fix the highlighted fields and try again.",
  notFound: "That party could not be found.",
  // Repeatable rows (minimal this round; the full editors are the next round).
  officers: {
    heading: "Officers",
    empty: "No officers recorded yet.",
    add: "Add officer",
    remove: (role: string) => `Remove ${role || "officer"}`,
    roleLabel: "Role",
    nameLabel: "Name",
    nameHint: "Leave blank if the seat is vacant or undocumented.",
  },
  sourcesEditor: {
    heading: "Sources",
    empty: "No sources recorded yet. Every claim-bearing fact should cite one.",
    add: "Add source",
    remove: (title: string) => `Remove ${title || "source"}`,
    titleLabel: "Title",
    urlLabel: "URL",
    statusLabel: "Status",
  },
} as const;
