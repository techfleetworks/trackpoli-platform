import type { FactOrOpinion, PoliticianLevel } from "./politicianTypes";

// Public politician-profile domain types (Phase 3 / ADR-0065). These describe the **published projection**
// a public, unauthenticated reader sees — published, denormalized, source-backed facts only — never the
// admin draft/workflow tables (decisions.md: "Public pages read only a published, denormalized
// projection"). This is a THIRD projection owner, distinct from both the public `Party` type (../parties)
// and the admin `PoliticianRecord` (./politicianTypes): the public politician read and the admin
// politician read are two different reads, never one shared table view (ADR-0052/0065).
//
// The fixture reader in this folder stands in for the Supabase *published* view until it lands; the type
// is the seam, so the data source changes behind it with no UI change. Types live beside the service
// (services AGENTS.md); the UI depends down onto this, never up. The cross-cutting `FactOrOpinion` marker
// is imported from the one owner (politicianTypes), never redefined here.

/**
 * Source/verification state for the subject's published facts. A statement about the *source*, not a
 * judgement that a claim is true (mirrors the parties projection's `SourceStatus` intent — "Labels reflect
 * source status, not a judgement that a claim is true"). `verified` = a cited, checked source is attached;
 * `update_pending` = published but a refresh/recheck is outstanding.
 */
export type PoliticianSourceStatus = "verified" | "update_pending";

/**
 * How a tracked promise has turned out, as the published record states it from sources. `unrated` is an
 * honest "not yet assessed" — never a silent gap. Outcome is spelled out in words in the UI (never colour
 * alone — WCAG 1.4.1).
 */
export type PromiseOutcome = "kept" | "in_progress" | "stalled" | "broken" | "unrated";

/** Kind of political-timeline event in the published projection (past jobs & party changes, §6a). */
export type TimelineEventKind =
  | "office_won"
  | "office_lost"
  | "office_held"
  | "party_change"
  | "worth_checking";

/** Kind of official channel the subject can be reached or verified through. */
export type ChannelKind = "website" | "social" | "office" | "email" | "phone";

/**
 * One source citation attached to a published claim. TrackPoli is source-backed, so every claim that can
 * carry a source renders one. `url` is an absolute http(s) link (validated at the write seam); the
 * component renders it as a safe external link (rel="noopener noreferrer").
 */
export interface PublicSource {
  /** Human label for the link, e.g. "Order Paper, 12 Mar 2026". */
  readonly label: string;
  /** Absolute http(s) URL of the cited source. */
  readonly url: string;
  /** Publisher/outlet, e.g. "National Assembly" or "Premium Times". */
  readonly publisher: string;
  /** ISO date (YYYY-MM-DD) the source is dated, when known. */
  readonly date?: string;
}

/** A tracked campaign/office promise, with its outcome, fact/opinion marker and source. */
export interface PublicPromise {
  readonly id: string;
  /** Plain-language statement of the promise. */
  readonly text: string;
  readonly outcome: PromiseOutcome;
  /** Whether this entry is a verifiable record or an editorial characterisation. */
  readonly factOrOpinion: FactOrOpinion;
  readonly source: PublicSource;
}

/** A stated position/stance on a topic (the "where they stand" / manifesto list). */
export interface PublicPosition {
  readonly id: string;
  /** Short topic label, e.g. "Education funding". */
  readonly topic: string;
  /** Plain-language summary of the stated position. */
  readonly stance: string;
  readonly factOrOpinion: FactOrOpinion;
  readonly source: PublicSource;
}

/**
 * One event on the political timeline (past jobs & party changes). `kind` is the single source of the
 * event's classification *and* of the "worth checking" state: a `kind` of `"worth_checking"` is a
 * Tier-3/legal item surfaced calmly behind a neutral marker (allegation-vs-outcome wording, never a
 * verdict), per the redesign; there is no separate boolean mirroring it (ADR-0065 — one source of truth,
 * and no field the UI does not render).
 */
export interface PublicTimelineEvent {
  readonly id: string;
  /** Year the event is dated (year-only matches Nigerian-record reality; ADR-0058). */
  readonly year: number;
  readonly kind: TimelineEventKind;
  /** Plain-language label, e.g. "Elected Senator, Anambra Central". */
  readonly label: string;
  /** A source is present for most events; some pre-politics anchor nodes carry none. */
  readonly source?: PublicSource;
}

/** An official way to reach or verify the subject. `verified` drives the "verified channel" marker. */
export interface PublicChannel {
  readonly kind: ChannelKind;
  /** Display label, e.g. "Official website" or "@amara_ng". */
  readonly label: string;
  /** Absolute http(s) URL (or mailto:/tel: for email/phone). */
  readonly url: string;
  readonly verified: boolean;
}

/**
 * One politician as the public profile shows them — the published projection. Pronoun is deliberately
 * absent: this slice's copy is pronoun-neutral, so the projection does not carry a field nothing renders
 * (ADR-0065); gendered public copy, when it lands, reads the pronoun from the record, never inferred.
 */
export interface PublicPolitician {
  /** URL-safe stable id; also the profile route segment. */
  readonly slug: string;
  readonly fullName: string;
  /** Office held, e.g. "Senator, Anambra Central". */
  readonly office: string;
  readonly level: PoliticianLevel;
  readonly constituency: string;
  readonly state: string;
  /** Local Government Area — present for lga-level records, omitted otherwise. */
  readonly lga?: string;
  readonly partyAbbreviation: string;
  readonly partyName: string;
  readonly sourceStatus: PoliticianSourceStatus;
  /** ISO date (YYYY-MM-DD) the record was last checked. */
  readonly lastCheckedAt: string;
  /** ISO date the live version was published. */
  readonly publishedAt: string;
  /** One-paragraph bio shown first; the reader expands the rest. */
  readonly bioShort: string;
  /** The remainder of the bio, revealed by "Read more". Optional when the short bio is the whole bio. */
  readonly bioFull?: string;
  readonly promises: readonly PublicPromise[];
  readonly positions: readonly PublicPosition[];
  readonly timeline: readonly PublicTimelineEvent[];
  readonly channels: readonly PublicChannel[];
}
