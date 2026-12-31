import type { FactOrOpinion } from "@/services/politicians/positionsEditor";

// Feature copy for the Positions editor (Epic 6 / ADMIN_BUILD_SPEC §4.6). Plain language
// (usability-ux-universal-design); copy lives in the feature layer, never in ui/ primitives or the service.
// A position is a NESTED claim: an issue + a plain stance + a fact/opinion marker, evidenced by 0..n sourced,
// dated quotes. The §4.6 "No verified position yet" toggle withholds the row and publishes as that phrase,
// never blank (§5 "unavailable, not blank").

export const FACT_OPINION_OPTIONS: readonly { value: FactOrOpinion; label: string }[] = [
  { value: "fact", label: "Fact" },
  { value: "opinion", label: "Opinion" },
];

export const PUBLISH_BLOCKER_COPY: Readonly<Record<string, string>> = {
  "no-verified-position": "Marked “no verified position yet” — it will show publicly as that, never blank.",
  "no-issue": "Name the issue this position is about.",
  "no-stance": "Add the plain-language stance.",
  "no-sourced-quote":
    "Add at least one quote with a dated source — a position cannot be published without a dated source.",
};

export const POSITIONS_EDITOR = {
  heading: "Positions",
  description:
    "The politician’s stated positions on issues, each in plain language, marked fact or opinion, and evidenced by dated, sourced quotes. A position cannot be published without a dated source.",
  factOpinionNote:
    "“Fact” records what the subject verifiably stated (evidenced by a sourced quote); “opinion” marks an editorial characterisation.",
  addPosition: "Add a position",
  empty: "No positions yet. Add the first one.",
  fields: {
    issue: { label: "Issue", placeholder: "e.g. Healthcare funding" },
    stancePlain: {
      label: "Position (plain language)",
      placeholder: "e.g. Supports free primary healthcare, funded from the state budget.",
    },
    factOrOpinion: { label: "Fact or opinion" },
  },
  noVerifiedPosition: {
    label: "No verified position yet",
    hint: "Use when there is genuinely no verified position. It publishes as “No verified position yet”, never blank.",
  },
  quotes: {
    heading: "Sourced quotes",
    empty: "No quotes yet.",
    add: "Add a quote",
    fields: {
      quote: { label: "Quote", placeholder: "What the politician actually said, in their words." },
      date: { label: "Date said" },
      sourceUrl: { label: "Source URL", placeholder: "https://…" },
    },
    requiredQuote: "The quote text is required.",
    badUrl: "Enter a valid http(s) URL.",
    remove: "Remove quote",
  },
  removePosition: "Remove position",
  notPublishable: "Not ready to publish:",
  publishable: "Ready to publish.",
  requiredIssue: "The issue is required.",
  requiredStance: "The plain-language position is required.",
  save: "Save changes",
  pending: "Saving…",
  error: "Something went wrong and the changes could not be processed. Please try again.",
  pendingWritePath: {
    heading: "Changes validated — not saved yet",
    body: "These edits passed validation. Saving them to the database is the next step: it re-enters the record into review (verify, then publish, are separate human steps). That write path is built in Phase 2.",
  },
} as const;
