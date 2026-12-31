import type { TimelineEventType } from "@/services/politicians/timelineEditor";
import type { FactOrOpinion } from "@/services/politicians/politicianTypes";

// Feature copy for the Timeline / Career editor (Epic 6 / ADMIN_BUILD_SPEC §4.7). Plain language
// (usability-ux-universal-design); copy lives in the feature layer, never in ui/ primitives or the service.
// Note the deliberate framing of "worth checking": it is a reader-facing editorial flag, NOT an admin to-do, so
// the copy says so explicitly and never implies the editor must "fix" it.

export const EVENT_TYPE_OPTIONS: readonly { value: TimelineEventType; label: string }[] = [
  { value: "office", label: "Took office" },
  { value: "election_won", label: "Won election" },
  { value: "election_lost", label: "Lost election" },
  { value: "party_change", label: "Changed party" },
  { value: "legal_integrity", label: "Legal / integrity" },
  { value: "entered_politics", label: "Entered politics" },
  { value: "pre_political", label: "Pre-political life" },
  { value: "other", label: "Other" },
];

export const FACT_OPINION_OPTIONS: readonly { value: FactOrOpinion; label: string }[] = [
  { value: "fact", label: "Fact" },
  { value: "opinion", label: "Opinion" },
];

export const PUBLISH_BLOCKER_COPY: Readonly<Record<string, string>> = {
  "no-when": "Add when it happened.",
  "no-event": "Add the event description.",
  "no-source": "Add a source URL — a timeline event cannot be published without a source.",
  "source-undated": "Add the source’s date — a timeline event cannot be published without a dated source.",
};

export const TIMELINE_EDITOR = {
  heading: "Timeline & career",
  description:
    "Career and record events — when each happened, what it was, and a dated source. A timeline event cannot be published without a dated source. Party bands on the public timeline come from the politician’s party affiliations, not from here.",
  addEvent: "Add an event",
  empty: "No timeline events yet. Add the first one.",
  fields: {
    whenLabel: { label: "When", placeholder: "e.g. 2019, May 2023, or 2015–2019" },
    whenSort: { label: "Sort date", hint: "Optional — used only to order the timeline." },
    type: { label: "Type" },
    event: { label: "Event", placeholder: "e.g. Won the gubernatorial election." },
    factOrOpinion: { label: "Fact or opinion" },
    lastChecked: { label: "Last checked" },
    sourceUrl: { label: "Source URL", placeholder: "https://…" },
    sourceDate: { label: "Source date" },
  },
  worthChecking: {
    label: "Flag “worth checking” for readers",
    hint: "A public, reader-facing marker that this event may warrant a closer look — NOT an admin to-do, and it does not stop the event being published.",
  },
  remove: "Remove",
  notPublishable: "Not ready to publish:",
  publishable: "Ready to publish.",
  badUrl: "Enter a valid http(s) URL.",
  requiredWhen: "The “when” is required.",
  requiredEvent: "The event description is required.",
  save: "Save changes",
  pending: "Saving…",
  error: "Something went wrong and the changes could not be processed. Please try again.",
  pendingWritePath: {
    heading: "Changes validated — not saved yet",
    body: "These edits passed validation. Saving them to the database is the next step: it re-enters the record into review (verify, then publish, are separate human steps). That write path is built in Phase 2.",
  },
} as const;
