// Pure derivations over an AdminParty draft (Epic 1.5). This is business logic, so it lives in the service
// layer, out of the components (decisions.md boundary rule), and is unit-tested directly. No React/DOM/DB
// import. Two facts the directory shows are COMPUTED here and nowhere else (one writer), so they can never
// drift from the draft they summarise:
//   • a party's source/verification status = the worst-of its claim-bearing sources, and
//   • data-completeness = the share of key fields that are populated.
// The "INEC verified" badge is simply `sourceStatus === "official"` — derived, never set by hand per screen.

import type { AdminParty, AdminPartyRow, SourceStatus } from "./adminPartyTypes";

/** True when a scalar/array field counts as "populated" for completeness (non-null, non-empty, non-blank). */
function isPopulated(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

// Worst-is-first ranking so a single unverified fact is never hidden behind verified ones.
const SOURCE_STATUS_RANK: Record<SourceStatus, number> = { missing: 2, "needs-review": 1, official: 0 };

/**
 * A party's overall source/verification status: the WORST status among its sources. A party with no
 * sources at all is "missing" — nothing is backed yet, so it is never shown as verified.
 */
export function derivePartySourceStatus(party: AdminParty): SourceStatus {
  if (party.sources.length === 0) return "missing";
  return party.sources.reduce<SourceStatus>((worst, source) => {
    return SOURCE_STATUS_RANK[source.status] > SOURCE_STATUS_RANK[worst] ? source.status : worst;
  }, "official");
}

/** The derived "INEC verified" badge state: only an all-official party is shown as verified. */
export function isInecVerified(party: AdminParty): boolean {
  return derivePartySourceStatus(party) === "official";
}

// The key fields completeness is measured against. Identity fields that are always present (full/common
// name, abbreviation) are excluded — they do not discriminate. Adding a field here is the single place that
// changes how completeness is scored across every screen.
const COMPLETENESS_FIELDS: readonly ((party: AdminParty) => unknown)[] = [
  (p) => p.ballotSymbol,
  (p) => p.foundingDate,
  (p) => p.registrationNumber,
  (p) => p.registeredSince,
  (p) => p.currentRole,
  (p) => p.statePresence,
  (p) => p.statedPosition,
  (p) => p.statedPriorities,
  (p) => p.issues,
  (p) => p.officers,
  (p) => p.organs,
  (p) => p.stateChapterCount,
  (p) => p.membershipFigures,
  (p) => p.federalSeats,
  (p) => p.stateGovernors,
  (p) => p.elections,
  (p) => p.coalitions,
  (p) => p.sources,
];

/** Share (0..1) of the key fields that are populated. Rounded to 2 dp so display is stable. */
export function computeDataCompleteness(party: AdminParty): number {
  const populated = COMPLETENESS_FIELDS.reduce((n, read) => n + (isPopulated(read(party)) ? 1 : 0), 0);
  return Math.round((populated / COMPLETENESS_FIELDS.length) * 100) / 100;
}

/** Project a full draft down to the directory table row — the computed facts included. */
export function toAdminPartyRow(party: AdminParty): AdminPartyRow {
  return {
    id: party.id,
    slug: party.slug,
    fullName: party.fullName,
    commonName: party.commonName,
    abbreviation: party.abbreviation,
    levelOfOperation: party.levelOfOperation,
    registrationStatus: party.registrationStatus,
    lastUpdated: party.lastUpdated,
    dataCompleteness: computeDataCompleteness(party),
    sourceStatus: derivePartySourceStatus(party),
  };
}
