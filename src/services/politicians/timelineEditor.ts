// Timeline / Career editor seam (Epic 6 / ADMIN_BUILD_SPEC §4.7, drives public 1.1.6). Pure logic (no
// React/DOM/Node) plus the single async entry point the editor calls. Like the positions edit seam (ADR-0057),
// the promises seam (ADR-0056), the create seam (ADR-0054) and the profile seam (ADR-0055), the SIGNATURE is
// the contract: today it validates a set of timeline events and returns a draft change-set WITHOUT persisting,
// and the Phase 2 Supabase body replaces it behind the same signature with no caller change.
//
// A timeline event is a dated career/record claim (§2 `timeline_events`, carrying the §5 trust-layer fields:
// a dated source, a fact/opinion marker, a last-checked date). Two things are specific to this editor:
//   - `worthChecking` is an EDITORIAL FLAG FOR READERS, not an admin to-do (§2, §95): it renders the outlined
//     marker publicly and does NOT block publishing — a flagged event is published WITH the flag. It is kept
//     out of the publish rules on purpose.
//   - Party bands derive from party affiliations (§4.7) and the party_change ↔ timeline consistency rule lives
//     in the party flow (§6a); neither is edited here. This editor only does CRUD over the events themselves,
//     including the `party_change` type.
//
// The §5 publish rule — "no publish without a dated source" — is encoded HERE, not in the view. The fact/opinion
// marker is the shared cross-cutting primitive from politicianTypes (one owner per fact); the UI depends down
// onto this service, never up.

import type { FactOrOpinion } from "./politicianTypes";
// FactOrOpinion is NOT re-exported here: per src/services/AGENTS.md the feature layer imports the shared marker
// straight from its owner (politicianTypes). The earlier editors re-export it only to preserve pre-existing
// import paths; this editor is new code, so it follows the rule directly.

/**
 * The kind of timeline event (§2 `timeline_events.type`). A closed enum; `other` is the neutral default so the
 * editor makes a deliberate choice. `party_change` events also arise from the party flow (§6a), but this editor
 * can create them directly too.
 */
export type TimelineEventType =
  | "office"
  | "election_won"
  | "election_lost"
  | "party_change"
  | "legal_integrity"
  | "entered_politics"
  | "pre_political"
  | "other";

export const TIMELINE_EVENT_TYPES: readonly TimelineEventType[] = [
  "office",
  "election_won",
  "election_lost",
  "party_change",
  "legal_integrity",
  "entered_politics",
  "pre_political",
  "other",
];

/**
 * One timeline event as the editor edits it. `id` is a client-side row id for this editing session only (the DB
 * id is assigned on the Phase 2 write). `whenLabel` is the human "when" that shows publicly (e.g. "2019",
 * "May 2023", "2015–2019"); `whenSort` is an optional sortable date used only to ORDER the timeline (§2
 * `when_sort`). `source` is an interim { url, date } pair standing in for the central Sources registry picker
 * (§6b) that replaces free-typed sources in Phase 2 — modelled now so the "dated source" publish rule has
 * something to check. `worthChecking` is a reader-facing editorial flag, not an admin to-do.
 */
export interface TimelineRow {
  readonly id: string;
  readonly whenLabel: string;
  readonly whenSort: string;
  readonly type: TimelineEventType;
  readonly event: string;
  readonly factOrOpinion: FactOrOpinion;
  readonly worthChecking: boolean;
  readonly lastCheckedAt?: string;
  readonly source: { readonly url: string; readonly date: string };
}

/** Per-row validation errors, keyed by field. A row with no entry is valid. */
export type TimelineRowErrors = Partial<Record<"whenLabel" | "event" | "source", string>>;
export type TimelineErrors = Readonly<Record<string, TimelineRowErrors>>;

export type SaveTimelineResult =
  | { readonly status: "invalid"; readonly errors: TimelineErrors }
  | { readonly status: "write-path-pending"; readonly rows: readonly TimelineRow[] }
  | { readonly status: "error"; readonly message: string };

let idCounter = 0;
function defaultId(): string {
  idCounter += 1;
  return `timeline-${idCounter}`;
}

/** A fresh, empty timeline event with a generated client id. Defaults: `other` type (neutral — the editor
 *  picks), `fact` (a timeline event is usually a factual record; the editor can switch to opinion), not flagged
 *  worth-checking. Pure apart from the injected id source (deterministic in tests). */
export function emptyTimelineRow(makeId: () => string = defaultId): TimelineRow {
  return {
    id: makeId(),
    whenLabel: "",
    whenSort: "",
    type: "other",
    event: "",
    factOrOpinion: "fact",
    worthChecking: false,
    lastCheckedAt: undefined,
    source: { url: "", date: "" },
  };
}

/** Whether a URL is an http(s) URL. Parse-guard (an unparseable string is simply not a source), not an error
 *  swallow: the catch records the unparseable outcome instead of bare-returning. */
function isHttpUrl(value: string): boolean {
  let url: URL | undefined;
  try {
    url = new URL(value.trim());
  } catch {
    url = undefined;
  }
  return url !== undefined && (url.protocol === "http:" || url.protocol === "https:");
}

/**
 * Validate the timeline events. Pure and non-mutating. `whenLabel` (the displayed "when") and `event` (the
 * description) are the event itself, so both are always required. A non-empty source URL must be a valid
 * http(s) URL. Empty optional fields are NOT errors — "not ready to publish" is the softer signal (see
 * `publishBlockers`), because a draft may legitimately be incomplete. Returns a map keyed by row id; an absent
 * id means that row is valid.
 */
export function validateTimeline(rows: readonly TimelineRow[]): TimelineErrors {
  const errors: Record<string, TimelineRowErrors> = {};
  for (const row of rows) {
    const rowErrors: TimelineRowErrors = {};
    if (row.whenLabel.trim() === "") {
      rowErrors.whenLabel = "required";
    }
    if (row.event.trim() === "") {
      rowErrors.event = "required";
    }
    if (row.source.url.trim() !== "" && !isHttpUrl(row.source.url)) {
      rowErrors.source = "bad-url";
    }
    if (Object.keys(rowErrors).length > 0) {
      errors[row.id] = rowErrors;
    }
  }
  return errors;
}

/** Why an event is not ready to publish (empty when ready). The §4.7 / §5 publish rules: a row must have a
 *  when-label, an event description, and a dated source (a valid URL AND a source date). `worthChecking` is
 *  deliberately NOT a blocker — a flagged event is published WITH the reader-facing flag. Pure. */
export function publishBlockers(row: TimelineRow): readonly string[] {
  const blockers: string[] = [];
  if (row.whenLabel.trim() === "") blockers.push("no-when");
  if (row.event.trim() === "") blockers.push("no-event");
  if (!isHttpUrl(row.source.url)) blockers.push("no-source");
  else if (row.source.date.trim() === "") blockers.push("source-undated");
  return blockers;
}

/** True when the event satisfies every §4.7 publish rule. */
export function isPublishable(row: TimelineRow): boolean {
  return publishBlockers(row).length === 0;
}

/**
 * Save the timeline events as a draft change-set. Async from day one so the Phase 2 DB implementation changes no
 * call site. Validates, and on a clean pass returns `write-path-pending` WITHOUT persisting — saving to Supabase
 * (which re-enters the record into awaiting_review per §1 and writes the audit log) is the Phase 2 write path.
 * It never claims a save occurred. The `error` arm is part of the contract from day one though today's body
 * cannot fail, so the Phase 2 swap needs no caller change.
 */
export async function saveTimelineDraft(rows: readonly TimelineRow[]): Promise<SaveTimelineResult> {
  const errors = validateTimeline(rows);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }
  return { status: "write-path-pending", rows };
}
