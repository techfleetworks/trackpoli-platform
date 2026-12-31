import type { ReviewChecklistKey } from "@/services/politicians/reviewWorkspace";

// Copy for the reviewer workspace (§4.12, canvas "NEW · Reviewer checklist"). Kept beside the component so the
// checklist wording and the three-decision governance read as one careful voice. The checklist labels are the
// five §4.12 / 6.6.1 items; each has a short "what to check" description so a reviewer knows what they attest.

export const REVIEW_WORKSPACE = {
  title: "Review",
  intro:
    "Records awaiting review. Verify moves a record to verified — it does NOT publish it; publishing is a separate human step.",
  reviewingAs: (name: string) => `Reviewing as ${name}. Your decision is recorded against your name.`,
  queueHeading: "Awaiting review",
  empty: "Nothing is awaiting review right now.",
  pickPrompt: "Choose a record from the queue to review it.",
  checklistHeading: "Verification checklist",
  checklistNote: "Every item must pass before you can verify. A conflict or a missing dated source blocks verifying until it is resolved.",
  noteLabel: "Reason / note",
  noteHintReturn: "Required when you return or reject — say what needs fixing.",
  decisions: {
    verifyHeading: "Verify",
    verify: "Verify",
    verifyDisabledHint: "Verify is available once every checklist item passes and any conflict is resolved.",
    needsCorrection: "Needs correction",
    reject: "Reject",
  },
  result: {
    pending: (status: string) =>
      `Recorded your decision — the record would move to "${status}" and your name would be captured against it. Nothing is saved yet: the review write path is Phase 2, so the record is unchanged. Verifying never publishes a record.`,
    invalidChecklist: "Every checklist item must pass and any conflict must be resolved before verifying.",
    invalidNote: "Give a reason when returning or rejecting a record.",
    invalidStatus: "Only a record awaiting review can be reviewed.",
    invalidReviewer: "A signed-in reviewer is required.",
    // Unexpected thrown failure (not a known §8.4 outcome): a neutral sentence, never a specific code's sentence.
    unexpected: "The review could not be recorded. Please try again.",
  },
} as const;

export const REVIEW_CHECKLIST_COPY: Readonly<Record<ReviewChecklistKey, { label: string; description: string }>> = {
  sourceAttachedDated: {
    label: "Source attached and dated",
    description: "At least one cited source is attached and carries a date.",
  },
  matchesSource: {
    label: "Claim matches the source",
    description: "Each changed claim says what the cited source actually says.",
  },
  factOpinionMarked: {
    label: "Fact / opinion marked",
    description: "Opinions and interpretations are labelled as such, not stated as fact.",
  },
  noUnresolvedConflict: {
    label: "No unresolved source conflict",
    description: "Any conflicting sources have been resolved explicitly, with a reason.",
  },
  pronounCorrect: {
    label: "Pronoun and gendered copy correct",
    description: "The pronoun matches the subject's own usage and the gendered copy reads correctly.",
  },
};
