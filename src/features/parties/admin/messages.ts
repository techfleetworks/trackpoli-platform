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
  // Deep-edit entry points surfaced from the directory row menu and the Add/Edit form.
  manage: {
    leadership: "Edit leadership",
    sources: "Manage sources",
  },
} as const;

// Leadership editor (Epic 1.5, ADR-0052): officers + party organs for one party.
export const LEADERSHIP = {
  title: (name: string) => `${name} — leadership`,
  backToParty: "Back to party",
  intro:
    "Edit the party's officers and its governing organs. Leave a name blank when a seat is vacant or not publicly documented — it is shown as an explicit placeholder, never a guess.",
  draftNotice:
    "Saving validates and previews the record. This does not persist yet — party data is imported from INEC later.",
  officers: {
    heading: "Officers",
    empty: "No officers recorded yet.",
    add: "Add officer",
    remove: (role: string) => `Remove ${role || "officer"}`,
    roleLabel: "Role",
    nameLabel: "Name",
    nameHint: "Leave blank if the seat is vacant or undocumented.",
    assumedLabel: "Assumed (as published)",
    termEndLabel: "Term end (as published)",
    sourceLabel: "Source",
    sourceNone: "No source linked",
  },
  organs: {
    heading: "Party organs",
    description: "The governing bodies, in the order the party lists them.",
    empty: "No organs recorded yet.",
    add: "Add organ",
    remove: (name: string) => `Remove ${name || "organ"}`,
    nameLabel: "Organ name",
    moveUp: (name: string) => `Move ${name || "organ"} up`,
    moveDown: (name: string) => `Move ${name || "organ"} down`,
  },
  save: { label: "Save leadership", pending: "Saving…" },
  cancel: "Cancel",
  saved: (name: string) => `Leadership for ${name} saved.`,
  formError: "Fix the highlighted fields and try again.",
} as const;

// Sources & verification manager (Epic 1.5, ADR-0052): one party's sources, their status, and the
// append-only correction trail.
export const SOURCES_MANAGER = {
  title: (name: string) => `${name} — sources & verification`,
  backToParty: "Back to party",
  intro:
    "Manage the sources every claim-bearing fact cites. 'Verify' stamps today's date and marks the source official; corrections are an append-only audit trail — a note is added, nothing is overwritten.",
  draftNotice:
    "Changes validate and preview the record. This does not persist yet — party data is imported from INEC later.",
  columns: {
    source: "Source",
    status: "Status",
    published: "Published",
    verified: "Last verified",
    added: "Added",
    actions: "Actions",
  },
  empty: {
    title: "No sources yet",
    body: "Add the first source so claims can cite it.",
  },
  add: "Add source",
  neverVerified: "Never verified",
  verify: "Verify",
  verifiedToast: (title: string) => `${title} marked official and verified today.`,
  addCorrection: "Add correction",
  correctionHeading: "Correction history",
  correctionEmpty: "No corrections recorded.",
  correctionNoteLabel: "What was corrected",
  correctionByLabel: "Recorded by (optional)",
  correctionSave: "Record correction",
  correctionCancel: "Cancel",
  correctionAddedToast: "Correction recorded.",
  correctionBy: (by: string | null) => (by ? `by ${by}` : "unattributed"),
  remove: (title: string) => `Remove ${title || "source"}`,
  titleLabel: "Title",
  urlLabel: "URL",
  statusLabel: "Status",
  publishedLabel: "Publication date (as published)",
  save: { label: "Save sources", pending: "Saving…" },
  cancel: "Cancel",
  saved: (name: string) => `Sources for ${name} saved.`,
  formError: "Fix the highlighted fields and try again.",
} as const;

// Corrections queue (Epic 1.5, ADR-0052): the cross-party work list of sources still needing attention.
export const CORRECTIONS = {
  title: "Corrections queue",
  intro:
    "Every source across all parties that still needs editorial attention — missing or awaiting review. Clear the queue by verifying each source or recording a correction in its party's sources manager.",
  filterLabel: "Status",
  filterAll: "All needing attention",
  columns: {
    party: "Party",
    source: "Source",
    status: "Status",
    verified: "Last verified",
    corrections: "Corrections",
    actions: "Actions",
  },
  manage: "Manage sources",
  neverVerified: "Never verified",
  correctionsCount: (n: number) => (n === 1 ? "1 correction" : `${n} corrections`),
  count: (shown: number, total: number) => `Showing ${shown} of ${total}`,
  loading: "Loading the corrections queue…",
  error: {
    title: "Couldn't load the queue",
    body: "Something went wrong on our side. Try again in a moment.",
    retry: "Try again",
  },
  empty: {
    title: "Queue clear",
    body: "Every source is official. Nothing needs attention right now.",
  },
  noResults: {
    title: "Nothing matches this filter",
    body: "Try a different status.",
  },
} as const;
