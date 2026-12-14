// Pure mappers between an AdminParty draft and the form's values (Epic 1.5). Client-safe (no server/DB
// import) so the Add/Edit form imports them directly: `emptyPartyFormValues()` seeds a new party and
// `partyToFormValues()` prefills the edit form. Round-tripping through these keeps the form's shape and the
// draft model in lockstep.

import type { AdminParty } from "./adminPartyTypes";
import type { PartyFormValues } from "./partyFormSchema";

/** Defaults for a brand-new party. Required text is empty (validated on submit); enums take a safe default. */
export function emptyPartyFormValues(): PartyFormValues {
  return {
    fullName: "",
    commonName: "",
    abbreviation: "",
    ballotSymbol: null,
    logoUrl: null,
    alternativeNames: [],
    foundingDate: null,
    registrationStatus: "registered",
    registrationName: null,
    registrationNumber: null,
    registeredSince: null,
    levelOfOperation: "national",
    currentRole: null,
    statePresence: [],
    statedPosition: null,
    statedPriorities: [],
    issues: [],
    officers: [],
    organs: [],
    stateChapterCount: null,
    lgaWardChapters: null,
    membershipFigures: null,
    federalSeats: null,
    stateGovernors: null,
    elections: [],
    resultsImportStatus: "awaiting-import",
    coalitions: [],
    sources: [],
  };
}

/** Map an existing draft into form values for the edit screen. */
export function partyToFormValues(party: AdminParty): PartyFormValues {
  return {
    fullName: party.fullName,
    commonName: party.commonName,
    abbreviation: party.abbreviation,
    ballotSymbol: party.ballotSymbol,
    logoUrl: party.logoUrl,
    alternativeNames: [...party.alternativeNames],
    foundingDate: party.foundingDate,
    registrationStatus: party.registrationStatus,
    registrationName: party.registrationName,
    registrationNumber: party.registrationNumber,
    registeredSince: party.registeredSince,
    levelOfOperation: party.levelOfOperation,
    currentRole: party.currentRole,
    statePresence: [...party.statePresence],
    statedPosition: party.statedPosition,
    statedPriorities: [...party.statedPriorities],
    issues: [...party.issues],
    officers: party.officers.map((o) => ({ ...o })),
    organs: party.organs.map((o) => ({ ...o })),
    stateChapterCount: party.stateChapterCount,
    lgaWardChapters: party.lgaWardChapters,
    membershipFigures: party.membershipFigures,
    federalSeats: party.federalSeats,
    stateGovernors: party.stateGovernors,
    elections: party.elections.map((e) => ({ ...e })),
    resultsImportStatus: party.resultsImportStatus,
    coalitions: party.coalitions.map((c) => ({ ...c, partners: [...c.partners] })),
    sources: party.sources.map((s) => ({ ...s, correctionHistory: s.correctionHistory.map((h) => ({ ...h })) })),
  };
}
