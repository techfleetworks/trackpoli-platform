// Feature copy for the admin Politicians list (Epic 6 / ADMIN_BUILD_SPEC §4.1). Plain language
// (usability-ux-universal-design), kept out of the ui/ primitives (the dependency points features -> ui,
// never the reverse). The list is read-only in this slice: row actions (edit, send to review, bulk change
// party) and their copy arrive with the write/workflow path in later PRs, so nothing here promises an action
// the screen cannot yet perform.

export const POLITICIANS_LIST = {
  title: "Politicians",
  /** Primary action in the list header → the Create politician form (§4.2). */
  addPolitician: "Add politician",
  searchLabel: "Search politicians",
  searchPlaceholder: "Search by name, office or constituency",
  columns: {
    name: "Name",
    party: "Party",
    location: "Location",
    status: "Status",
    sources: "Sources",
    lastChecked: "Last checked",
  },
  // Status quick-filter tabs: "All" plus the six lifecycle statuses (ADR-0051).
  tabs: {
    all: "All",
    draft: "Draft",
    awaiting_review: "Awaiting review",
    verified: "Verified",
    published: "Published",
    needs_correction: "Needs correction",
    rejected: "Rejected",
  },
  /** Shown in the Last checked cell when the record has no last-checked date (never blank — §1). */
  unavailable: "Unavailable",
  /** Sources cell / trust indicators. */
  sources: {
    none: "No sources",
    problem: "Source issue",
    count: (n: number) => `${n} ${n === 1 ? "source" : "sources"}`,
  },
  aiPopulated: "AI-populated",
  missingFields: (n: number) => `${n} missing ${n === 1 ? "field" : "fields"}`,
  empty: {
    title: "No politicians match these filters",
    body: "Try a different search or status, or clear the filters.",
    clear: "Clear filters",
    /** Shown in the empty state when no filter is active (a genuinely empty registry) — §4.2 / P26. */
    addFirst: "Add your first politician",
  },
  count: (shown: number, total: number) => `Showing ${shown} of ${total}`,
} as const;
