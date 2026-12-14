// Admin (back-office) party draft model — Epic 1.5 (Party Profile & Directory). This is the *draft*
// the editorial team works on, distinct from the slim public *published projection* in `partyTypes.ts`
// (decisions.md: "the admin app works on the live draft tables … Public pages read only a published,
// denormalized projection"). It is deliberately framework-free (no React/DOM/Supabase import) so the
// client form, the list service, and the (future) write path all share one contract. The fixture reader
// in this folder stands in for the Supabase draft tables until they land (ADR-0038); this type is the
// seam, so the data source can change behind it with no UI change.
//
// Controlled vocabularies (registration, level, source, election, coalition, results-import) are defined
// ONCE here as string-literal unions + value arrays + label maps, and reused everywhere — never free text
// re-typed per screen (the PRD's "controlled vocabularies defined centrally and reused" rule).

/* ─────────────────────────── Controlled vocabularies ─────────────────────────── */

/** INEC registration state of the party. */
export type RegistrationStatus = "registered" | "suspended" | "deregistered";
export const REGISTRATION_STATUSES = ["registered", "suspended", "deregistered"] as const;
export const REGISTRATION_STATUS_LABEL: Record<RegistrationStatus, string> = {
  registered: "Registered",
  suspended: "Suspended",
  deregistered: "Deregistered",
};

/** Where the party operates. Drives the "Level of operation" facet. */
export type LevelOfOperation = "national" | "regional" | "state" | "lga";
export const LEVELS_OF_OPERATION = ["national", "regional", "state", "lga"] as const;
export const LEVEL_OF_OPERATION_LABEL: Record<LevelOfOperation, string> = {
  national: "National",
  regional: "Regional",
  state: "State",
  lga: "LGA",
};

/**
 * Source/verification state. A statement about the *source*, NOT a judgement that a claim is true
 * (the editorial rule: labels reflect source status, not our assessment). The party-level badge
 * ("INEC verified" / "Update pending") is DERIVED from these, never set by hand per screen — see
 * `partyProjection.ts`.
 */
export type SourceStatus = "official" | "needs-review" | "missing";
export const SOURCE_STATUSES = ["official", "needs-review", "missing"] as const;
export const SOURCE_STATUS_LABEL: Record<SourceStatus, string> = {
  official: "Official",
  "needs-review": "Needs review",
  missing: "Missing",
};

/** Result state of one election the party contested. */
export type ElectionStatus = "contested" | "won" | "lost" | "awaiting-results";
export const ELECTION_STATUSES = ["contested", "won", "lost", "awaiting-results"] as const;
export const ELECTION_STATUS_LABEL: Record<ElectionStatus, string> = {
  contested: "Contested",
  won: "Won",
  lost: "Lost",
  "awaiting-results": "Awaiting results",
};

/**
 * Coalition/alliance state. "active" and "historical" are DISTINCT states, never overwritten — a
 * historical coalition is kept as a record, not deleted when it ends (editorial rule).
 */
export type CoalitionStatus = "active" | "historical";
export const COALITION_STATUSES = ["active", "historical"] as const;
export const COALITION_STATUS_LABEL: Record<CoalitionStatus, string> = {
  active: "Active",
  historical: "Historical",
};

/** Whether the party's electoral results have been imported yet. "Awaiting import" is a first-class state. */
export type ResultsImportStatus = "imported" | "awaiting-import" | "pending-inec";
export const RESULTS_IMPORT_STATUSES = ["imported", "awaiting-import", "pending-inec"] as const;
export const RESULTS_IMPORT_STATUS_LABEL: Record<ResultsImportStatus, string> = {
  imported: "Imported",
  "awaiting-import": "Awaiting import",
  "pending-inec": "Pending INEC results",
};

/* ─────────────────────────── Nested records ─────────────────────────── */

/** One correction applied to a source, for the audit trail. Append-only (never overwritten). */
export interface CorrectionEntry {
  readonly id: string;
  /** ISO timestamp the correction was recorded. */
  readonly at: string;
  readonly note: string;
  /** Who recorded it, or null when not attributed. */
  readonly by: string | null;
}

/** A source record every claim-bearing field references. */
export interface SourceRecord {
  readonly id: string;
  readonly title: string;
  /** URL or origin of the source; null when the source is offline/undocumented. */
  readonly url: string | null;
  readonly status: SourceStatus;
  /** Verbatim publication date of the source (ISO or as published); null when unknown. */
  readonly publicationDate: string | null;
  /** When an editor last verified the source against the claim; null when never verified. */
  readonly lastVerifiedDate: string | null;
  /** When the source was added to the record (ISO). */
  readonly addedDate: string;
  readonly correctionHistory: readonly CorrectionEntry[];
}

/** A leadership officer row. `name` is nullable so a vacant/undocumented office is explicit, never blank. */
export interface Officer {
  readonly id: string;
  /** The office held, e.g. "National Chairman". */
  readonly role: string;
  /** Office-holder's name, or null when the seat is vacant/undocumented. */
  readonly name: string | null;
  /** Verbatim date the officer assumed the role; null when undocumented. */
  readonly assumedDate: string | null;
  /** Verbatim term-end date; null while serving / undocumented. */
  readonly termEnd: string | null;
  /** The source this leadership fact is drawn from; null when unsourced. */
  readonly sourceId: string | null;
}

/** A party organ (NEC, NWC, …), ordered as the structure lists them. */
export interface PartyOrgan {
  readonly id: string;
  readonly name: string;
  readonly order: number;
}

/** One election the party contested. */
export interface ElectionResult {
  readonly id: string;
  readonly year: number;
  /** Election type, e.g. "Presidential", "Governorship". */
  readonly type: string;
  readonly status: ElectionStatus;
  readonly sourceId: string | null;
}

/** A coalition/alliance the party is or was part of. */
export interface Coalition {
  readonly id: string;
  readonly name: string;
  readonly status: CoalitionStatus;
  readonly partners: readonly string[];
  /** Verbatim start date; null when undocumented. */
  readonly startDate: string | null;
  /** Verbatim end date; null WHILE ACTIVE (distinct from an undocumented historical end). */
  readonly endDate: string | null;
  readonly description: string | null;
  readonly sourceId: string | null;
}

/* ─────────────────────────── The party draft ─────────────────────────── */

/**
 * One party as the admin draft holds it. Every nullable field below is an EXPLICIT missing state the UI
 * renders as a labelled placeholder (e.g. "Not publicly documented", "Awaiting import"), never as a blank.
 * `statedPosition` / `statedPriorities` / `issues` are the party's OWN self-description, labelled as such
 * in the UI — not TrackPoli's assessment.
 */
export interface AdminParty {
  readonly id: string;
  /** URL-safe stable id; also the public profile route segment. */
  readonly slug: string;

  // Identity
  readonly fullName: string;
  readonly commonName: string;
  readonly abbreviation: string;
  /** Registered ballot symbol, e.g. "Broom"; null when none is published. */
  readonly ballotSymbol: string | null;
  readonly logoUrl: string | null;
  readonly alternativeNames: readonly string[];
  /** Verbatim founding date; null when undocumented. */
  readonly foundingDate: string | null;

  // Registration
  readonly registrationStatus: RegistrationStatus;
  readonly registrationName: string | null;
  /** INEC registration number; null → placeholder (not every party publishes one). */
  readonly registrationNumber: string | null;
  /** Verbatim "registered since" date; null when undocumented. */
  readonly registeredSince: string | null;
  readonly levelOfOperation: LevelOfOperation;
  /** The party's current role, e.g. "Ruling party", "Opposition"; null when not applicable. */
  readonly currentRole: string | null;
  /** Explicit list of states the party is present in; empty array is a valid "none recorded" state. */
  readonly statePresence: readonly string[];

  // Ideology & platform — party self-described
  readonly statedPosition: string | null;
  readonly statedPriorities: readonly string[];
  readonly issues: readonly string[];

  // Leadership
  readonly officers: readonly Officer[];

  // Structure
  readonly organs: readonly PartyOrgan[];
  /** e.g. "36 + FCT"; null when undocumented. */
  readonly stateChapterCount: string | null;
  readonly lgaWardChapters: string | null;
  /** null → "Not publicly documented". */
  readonly membershipFigures: string | null;

  // Electoral record
  readonly federalSeats: number | null;
  /** null → "Awaiting import". */
  readonly stateGovernors: number | null;
  readonly elections: readonly ElectionResult[];
  readonly resultsImportStatus: ResultsImportStatus;

  // Coalitions
  readonly coalitions: readonly Coalition[];

  // Sources
  readonly sources: readonly SourceRecord[];

  // Meta
  /** ISO timestamp the draft was last updated. */
  readonly lastUpdated: string;
}

/* ─────────────────────────── List-row projection ─────────────────────────── */

/**
 * The row the admin Party Directory table shows — a derived projection of `AdminParty`, never a hand-kept
 * copy. `dataCompleteness` (0..1) and `sourceStatus` are COMPUTED from the draft in `partyProjection.ts`
 * (one writer), so they cannot drift from the facts they summarise.
 */
export interface AdminPartyRow {
  readonly id: string;
  readonly slug: string;
  readonly fullName: string;
  readonly commonName: string;
  readonly abbreviation: string;
  readonly levelOfOperation: LevelOfOperation;
  readonly registrationStatus: RegistrationStatus;
  /** ISO timestamp (formatted for display by the view). */
  readonly lastUpdated: string;
  /** 0..1 share of key fields populated; computed, never stored. */
  readonly dataCompleteness: number;
  /** Worst-of the party's claim-bearing source statuses; computed, never set per-row. */
  readonly sourceStatus: SourceStatus;
}
