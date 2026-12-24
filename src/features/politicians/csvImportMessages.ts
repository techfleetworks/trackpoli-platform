import type { ImportAction } from "@/services/politicians/csvImport";

// User-facing copy for the CSV import screen (§4.10). Kept out of the component so the view holds no prose and
// the copy is translatable/reviewable in one place (usability-ux-universal-design: plain language). Reason
// codes from the service are already plain sentences; this file owns the chrome around them.

export const CSV_IMPORT = {
  title: "Import politicians from CSV",
  intro:
    "Upload a CSV to add or update politician records. Every imported row lands as a draft — nothing is published. Rows that are missing a source, look like a duplicate, or need a closer look are held back for review.",
  steps: ["Upload", "Validate & preview", "De-duplicate", "Commit"] as const,
  fileLabel: "CSV file",
  fileHint: "A header row plus one row per politician. Required columns: full name, office, constituency, state. Optional: level, LGA, pronoun, primary source URL.",
  chooseAnother: "Choose a different file",
  tooLarge: "That file is too large to import. Split it into smaller files (roughly a few thousand rows each) and try again.",
  readError: "That file could not be read. Make sure it is a plain-text .csv file and try again.",
  unknownColumnsLabel: "Columns ignored (not recognised):",
  counts: {
    heading: "What this import will do",
    new: "New records",
    update: "Updates to existing records",
    flag: "Held back for review",
  },
  table: {
    caption: "Preview of every row in the file, with what the import would do and why.",
    row: "Row",
    name: "Full name",
    office: "Office",
    action: "Action",
    detail: "Notes",
  },
  commit: "Commit import",
  commitHintHeldBack: (n: number) => `${n} flagged ${n === 1 ? "row is" : "rows are"} held back and will not be imported.`,
  result: {
    pending: (committed: number, heldBack: number) =>
      `Validated ${committed} ${committed === 1 ? "row" : "rows"} to import as drafts${heldBack > 0 ? `, with ${heldBack} held back for review` : ""} — but nothing is saved yet. Saving imported records is the Phase 2 data write path; this step confirms the batch is ready, it does not yet write to the database.`,
    nothing: (heldBack: number) =>
      `Nothing to import: all ${heldBack} ${heldBack === 1 ? "row was" : "rows were"} held back for review. Fix the flagged rows in the file and upload it again.`,
    error: "The import could not be prepared. See the message above and fix the file.",
  },
} as const;

/** The per-row action chip copy. The word carries the meaning (never colour alone — WCAG 1.4.1). */
export const ACTION_COPY: Record<ImportAction, { label: string; className: string }> = {
  new: { label: "New", className: "bg-secondary text-secondary-foreground" },
  update: { label: "Update", className: "border border-border bg-card text-foreground" },
  flag: { label: "Flag", className: "border border-dashed border-border bg-card text-foreground" },
};
