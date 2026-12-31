import type { PromiseStatus, FactOrOpinion } from "@/services/politicians/promisesEditor";

// Feature copy for the Promises editor (Epic 6 / ADMIN_BUILD_SPEC §4.5). Plain language
// (usability-ux-universal-design); copy lives in the feature layer, never in ui/ primitives or the service.
// The status definitions below are INTERIM: the rubric that officially decides Done / Under way / Stuck is a
// published editorial definition and is still an open question (§8). They are labelled as interim so the
// official rubric can replace them without a code change, and the editor captures a rationale either way.

export const STATUS_OPTIONS: readonly { value: PromiseStatus; label: string; definition: string }[] = [
  {
    value: "done",
    label: "Done",
    definition: "The promise was actually fulfilled — not merely worked on. Action is not completion.",
  },
  {
    value: "under_way",
    label: "Under way",
    definition: "Concrete, sourced action has been taken, but the promise is not yet fulfilled.",
  },
  {
    value: "stuck",
    label: "Stuck",
    definition: "No meaningful progress, or the work has stalled.",
  },
];

export const FACT_OPINION_OPTIONS: readonly { value: FactOrOpinion; label: string }[] = [
  { value: "fact", label: "Fact" },
  { value: "opinion", label: "Opinion" },
];

export const PUBLISH_BLOCKER_COPY: Readonly<Record<string, string>> = {
  unavailable: "Marked unavailable — it will show publicly as “unavailable”, never blank.",
  "no-text": "Add the promise text.",
  "no-source": "Add a source URL — a promise cannot be published without a source.",
  "source-undated": "Add the source’s date — a promise cannot be published without a dated source.",
};

export const PROMISES_EDITOR = {
  heading: "Promises",
  description:
    "Campaign and in-office promises, each with a status, a reason for that status, and a dated source. A promise cannot be published without a dated source.",
  statusRubricNote:
    "Status definitions are interim: the official Done / Under way / Stuck rubric is still being decided. Record your reason either way.",
  addPromise: "Add a promise",
  empty: "No promises yet. Add the first one.",
  fields: {
    text: { label: "Promise", placeholder: "e.g. Build 40km of rural roads in the first year." },
    status: { label: "Status" },
    statusRationale: {
      label: "Reason for this status",
      placeholder: "What evidence supports this status? (against the published rubric)",
    },
    madeDate: { label: "Date promised" },
    factOrOpinion: { label: "Fact or opinion" },
    lastChecked: { label: "Last checked" },
    sourceUrl: { label: "Source URL", placeholder: "https://…" },
    sourceDate: { label: "Source date" },
  },
  markUnavailable: {
    label: "Mark unavailable",
    hint: "Use when there is genuinely no verified value yet. It publishes as “unavailable”, never blank.",
  },
  remove: "Remove",
  notPublishable: "Not ready to publish:",
  publishable: "Ready to publish.",
  badUrl: "Enter a valid http(s) URL.",
  requiredText: "The promise text is required.",
  save: "Save changes",
  pending: "Saving…",
  error: "Something went wrong and the changes could not be processed. Please try again.",
  pendingWritePath: {
    heading: "Changes validated — not saved yet",
    body: "These edits passed validation. Saving them to the database is the next step: it re-enters the record into review (verify, then publish, are separate human steps). That write path is built in Phase 2.",
  },
} as const;
