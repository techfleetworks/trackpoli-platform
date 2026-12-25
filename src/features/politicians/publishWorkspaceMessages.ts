import type { PublishBlockKey, PublishWarningKey } from "@/services/politicians/publishWorkspace";

// Copy for the publish workspace (§1, ADR-0066 G3). Kept beside the component so the publish governance reads
// as one careful voice. Verify ≠ publish: this screen is the deliberate, separate step that takes a VERIFIED
// record public. The copy is HONEST about the deferred write path — it never claims a record went live.

export const PUBLISH_WORKSPACE = {
  title: "Publish",
  intro:
    "Verified records ready for the publish decision. Publishing is a separate, deliberate step from verifying — it is what makes a record public.",
  queueHeading: "Ready to publish",
  empty: "No verified records are waiting to be published right now.",
  pickPrompt: "Choose a verified record to review before publishing.",
  publishingAs: (name: string) => `Publishing as ${name}. Your action is recorded against your name.`,
  checklistHeading: "Before publishing",
  blocksHeading: "Must be fixed first",
  blocksNote: "These block publishing. Fix them on the record, then come back.",
  noBlocks: "Nothing is blocking publication.",
  warningsHeading: "Acknowledge before publishing",
  warningsNote: "Tick each one to confirm you have checked it. Publishing stays disabled until every warning is acknowledged.",
  publish: "Publish record",
  publishDisabledHint: "Publishing is available once nothing is blocking it and every warning is acknowledged.",
  result: {
    pending:
      "Recorded the publish decision — the record would move to “published” and go public, and your name would be captured against it. Nothing is saved yet: the publish write path is Phase 2, so the record is unchanged and not yet live.",
    conflict:
      "Someone else changed this record while you were on this screen, so it was not published. Reload to see their version before publishing.",
    invalidPublisher: "A signed-in publisher is required.",
    // A neutral sentence for an UNEXPECTED client-side failure (a thrown error). It is deliberately NOT a
    // §8.4 code: an exception is not a known governance outcome, so coercing it into a specific code (e.g.
    // invalid_transition) would show the reader a wrong, misleading reason. Mirrors ReviewWorkspace's generic
    // failure copy.
    unexpected: "The publish action could not be completed. Please try again.",
  },
} as const;

/** Sentences for the derivable publish BLOCKS (the §8.4 `publish_blocked` reasons, spelled out for a human). */
export const PUBLISH_BLOCK_COPY: Readonly<Record<PublishBlockKey, string>> = {
  required_fields_missing: "Some required fields are still empty. Fill them in on the record before publishing.",
  no_dated_source: "There is no cited source with a date. Attach a dated source before publishing.",
  unresolved_source_problem: "A source conflict or broken link is still open. Resolve it explicitly before publishing.",
};

/** Label + what-to-confirm for each publish WARNING (the §8.4 `warning_not_acknowledged` items). */
export const PUBLISH_WARNING_COPY: Readonly<Record<PublishWarningKey, { label: string; description: string }>> = {
  ai_populated: {
    label: "AI-populated — a human has checked it",
    description: "This record was populated by AI. Confirm a person has read it against its sources before it goes public.",
  },
};
