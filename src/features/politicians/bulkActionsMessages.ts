import type { BulkAction } from "@/services/politicians/bulkOperations";

// Copy for the bulk actions bar (§4.13, Figma P2 selection + P30–P33 change-party). Kept beside the component so
// the confirmation and partial-result wording reads as one careful voice. Bulk actions change live records, so
// the copy always states exactly how many will change and how many are skipped, and never claims a save that
// did not happen (the write path is Phase 2).

export const BULK_ACTIONS = {
  selectedCount: (n: number) => `${n} selected`,
  clear: "Clear selection",
  selectAllLabel: "Select all records",
  selectRowLabel: (name: string) => `Select ${name}`,
  actions: {
    sendToReview: "Send to review",
    changeParty: "Change party",
    delete: "Delete",
  } satisfies Record<BulkAction, string>,
  cancel: "Cancel",
  back: "Back",
  confirm: {
    sendToReview: (n: number) => `Send ${n} record${n === 1 ? "" : "s"} to review?`,
    changeParty: (n: number, party: string) => `Change ${n} record${n === 1 ? "" : "s"} to ${party}?`,
    delete: (n: number) => `Delete ${n} record${n === 1 ? "" : "s"}?`,
    deleteNote: "Deleted records go to Recently deleted and can be restored.",
    eligible: (n: number) => `${n} will change`,
    skipped: (n: number) => `${n} skipped`,
    skippedHeading: "Skipped — these are not changed",
    proceed: "Confirm",
  },
  changePartyForm: {
    heading: "Change party",
    partyLabel: "New party",
    partyPlaceholder: "Choose a party…",
    sourceLabel: "Source URL",
    sourceHint: "A dated, sourced record of the change — it also adds a 'party change' event to the public timeline (§6a).",
    dateLabel: "Effective date",
    next: "Preview change",
  },
  result: {
    pending: (action: string, n: number) =>
      `Recorded: ${n} record${n === 1 ? "" : "s"} would be ${action}. Nothing is saved yet — the bulk write path is Phase 2, so the records are unchanged. A real run reports each record's success or failure so any failures can be retried.`,
    nothingEligible: "None of the selected records are eligible for this action.",
    errorPrefix: "That bulk action could not run: ",
    changedVerb: {
      sendToReview: "sent to review",
      changeParty: "changed",
      delete: "deleted",
    } satisfies Record<BulkAction, string>,
    skippedHeading: "Skipped",
  },
} as const;
