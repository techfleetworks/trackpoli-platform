// Admin politician-record domain types (Epic 6 / ADMIN_BUILD_SPEC §2, §4.1). Unlike the public Party
// Directory types in ../parties (which describe the *published projection* a public reader sees), these
// describe the **admin record** as the Politicians management list shows it: records in EVERY workflow
// status, with the verify-before-publish lifecycle and the per-record trust signals the list surfaces.
// The fixture reader in this folder stands in for the Supabase admin view until it lands; the type is the
// seam, so the data source changes behind it with no UI change. Types live beside the service (services
// AGENTS.md: "Own your types… never imported from a component"); the UI depends down onto this, never up.

import type { RecordVersion } from "./recordVersion";
import type { ValueOrigin } from "./recordOrigin";

/**
 * Subject pronoun. Drives public gendered copy and is **never inferred** (CLAUDE.md / §2): it is set from
 * the subject's own/official usage, defaulting to they/them until an editor sets it from a source.
 */
export type Pronoun = "she_her" | "he_him" | "they_them";

/** Tier of office. Drives the level facet and the constituency labelling (§2 `politicians.level`). */
export type PoliticianLevel = "federal" | "state" | "lga";

/**
 * The fact-vs-opinion marker every published claim carries (§5 cross-cutting; surfaced in the public per-claim
 * trust layer, 2.3.1). It is a cross-cutting domain primitive, not owned by any single editor — the claim
 * editors (promises, positions, …) all read it from here, so there is ONE owner (services AGENTS.md: "one
 * owner per fact"). `fact` = a verifiable record (e.g. a sourced, dated quote of what the subject stated);
 * `opinion` = an editorial characterisation.
 */
export type FactOrOpinion = "fact" | "opinion";

/**
 * The record lifecycle status (ADR-0051, closed decision Q-2-05). SIX statuses: `verify` and `publish`
 * are distinct human steps (§1). A public reader only ever sees `published`; the admin list sees them all,
 * which is exactly why this is a separate admin type, not the public projection.
 */
export type RecordStatus =
  | "draft"
  | "awaiting_review"
  | "verified"
  | "published"
  | "needs_correction"
  | "rejected";

/**
 * One politician as the admin Politicians list shows it. This is the denormalized *list projection*: the
 * party is carried as its abbreviation/name (the DB holds `party_id fk`), and the trust signals the list
 * renders (source count, source problem, missing fields, AI-populated) are summarized here rather than
 * joined in the component. The full per-claim record (promises, positions, bills, …) belongs to the detail
 * screen and its own services (PR 2+), not this list reader.
 */
export interface PoliticianRecord {
  /** URL-safe stable id; also the detail route segment. */
  readonly slug: string;
  /**
   * Optimistic-locking version (`records.version`, ADR-0051). Monotonic, +1 on every content/status change
   * (never on ticks/flags). Every edit/transition sends the version it read; a save against a stale version
   * is a `version_conflict` and nothing is overwritten (ADR-0066 G1 / ADR-0067, the one owner of the rule is
   * [recordVersion.ts]). The public projection does not carry it — only the admin edit path needs it.
   */
  readonly version: RecordVersion;
  /** Full name as published/entered, e.g. "Amara Okonkwo". Matched by search. */
  readonly fullName: string;
  /** Subject pronoun; defaults to they/them, never inferred. */
  readonly pronoun: Pronoun;
  /** Office held or sought, e.g. "Senator, Anambra Central". Matched by search. */
  readonly office: string;
  readonly level: PoliticianLevel;
  /** Constituency/seat, e.g. "Anambra Central". Matched by search. */
  readonly constituency: string;
  /** State of the office (always present for federal/state/lga records). */
  readonly state: string;
  /** Local Government Area — present for lga-level records, omitted otherwise. */
  readonly lga?: string;
  /** Party abbreviation, e.g. "APC" (denormalized from `party_id` for the list row). */
  readonly partyAbbreviation: string;
  /** Full party name, e.g. "All Progressives Congress". */
  readonly partyName: string;
  /** Current lifecycle status; drives the status chip and the status filter. */
  readonly status: RecordStatus;
  /**
   * When the record's facts were last confirmed (`records.verified_at`, ADR-0077), ISO-8601, or `undefined`
   * → never verified. An axis INDEPENDENT of `status`: a `published` record can be unverified if its sources
   * went stale. Read it through [isVerified] in [recordVerification.ts] — never compare to `status`, and
   * never treat it as a boolean mirror of the `"verified"` status.
   */
  readonly verifiedAt?: string;
  /** ISO date (YYYY-MM-DD) the record was last checked, or `undefined` → shown as "unavailable". */
  readonly lastCheckedAt?: string;
  /** ISO date the live version was published, or `undefined` when it has never been published. */
  readonly publishedAt?: string;
  /** Number of cited sources attached. `0` drives the "no sources" tooltip (P21–P22). */
  readonly sourceCount: number;
  /** A source conflict or broken-link flag on this record; drives the source-issue tooltip (P21). */
  readonly hasSourceProblem: boolean;
  /** Required fields still missing; a non-empty list drives the missing-fields banner (P23). */
  readonly missingFields: readonly string[];
  /**
   * How this record's content was predominantly sourced (`origin`, plan rule 9): `admin` for a human-entered
   * record, `ai` when it was populated by AI-populate (drives the ✦ AI-populated badge, §4.11), `imported`
   * when it came from a bulk import (Phase 6). A denormalized projection rollup of the per-value origins —
   * the full per-field origin map arrives with the Phase 2 record. One owner of the enum is [recordOrigin.ts].
   */
  readonly origin: ValueOrigin;
}
