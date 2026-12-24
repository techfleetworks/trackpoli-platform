import type { ChannelKind } from "@/services/politicians/channelsEditor";

// Feature copy for the Channels editor (Epic 6 / ADMIN_BUILD_SPEC §4.8). Plain language
// (usability-ux-universal-design); copy lives in the feature layer, never in ui/ primitives or the service.
// A channel's trust signal is the admin-asserted "verified" flag plus the record-level "How we verify" block —
// there is no per-channel dated source. An unverified channel is blocked from publishing, because showing an
// unconfirmed page as "official" would mislead.

export const KIND_OPTIONS: readonly { value: ChannelKind; label: string }[] = [
  { value: "website", label: "Website" },
  { value: "x", label: "X (Twitter)" },
  { value: "facebook", label: "Facebook" },
  { value: "other", label: "Other" },
];

export const PUBLISH_BLOCKER_COPY: Readonly<Record<string, string>> = {
  "no-handle": "Add the handle or URL.",
  unverified: "Mark it verified once you have confirmed the page is genuinely theirs — an unverified channel is not published as official.",
};

export const CHANNELS_EDITOR = {
  heading: "Official channels",
  description:
    "The politician’s official pages — website and social accounts. Each is published only once you have confirmed it is genuinely theirs and marked it verified; an unverified channel is held back, never shown as official.",
  addChannel: "Add a channel",
  empty: "No channels yet. Add the first one.",
  fields: {
    kind: { label: "Kind" },
    handleOrUrl: { label: "Handle or URL", placeholder: "https://… or @handle" },
  },
  verified: {
    label: "Verified",
    hint: "Turn on once you have confirmed this page genuinely belongs to the politician. Required before it is published as official.",
  },
  howWeVerify: {
    label: "How we verify",
    placeholder:
      "Explain, in plain language, how these channels were confirmed (e.g. cross-checked against the office’s own website and a named directory).",
    hint: "A short public note, shown with the channels (1.1.7), so readers can see how these pages were confirmed.",
    missingNote: "Add a “How we verify” note so readers can see how these channels were confirmed.",
  },
  remove: "Remove",
  notPublishable: "Not ready to publish:",
  publishable: "Ready to publish.",
  badUrl: "Enter a valid http(s) URL (a website must be a full URL; a handle must not use an unsafe scheme).",
  requiredHandle: "The handle or URL is required.",
  save: "Save changes",
  pending: "Saving…",
  error: "Something went wrong and the changes could not be processed. Please try again.",
  pendingWritePath: {
    heading: "Changes validated — not saved yet",
    body: "These edits passed validation. Saving them to the database is the next step: it re-enters the record into review (verify, then publish, are separate human steps). That write path is built in Phase 2.",
  },
} as const;
