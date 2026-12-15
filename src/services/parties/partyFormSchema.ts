// The one validation contract for the Add/Edit Party form (Epic 1.5), shared by the client form and the
// write seam (`savePartyDraft`). Framework-free (zod only), so both edges validate identically — the
// validate-at-the-edge control from owasp-secure-coding-bdd: every free-text field is trimmed and
// length-bounded, every controlled field is a `z.enum` over the central vocabulary (never free text), and
// URLs are parsed. Required facts (identity, registration status, level) must be present; everything else
// is an explicit nullable, matching the draft model where a missing value is `null`, never blank.

import { z } from "zod";

import {
  COALITION_STATUSES,
  ELECTION_STATUSES,
  LEVELS_OF_OPERATION,
  REGISTRATION_STATUSES,
  RESULTS_IMPORT_STATUSES,
  SOURCE_STATUSES,
} from "./adminPartyTypes";

/** A nullable, trimmed, length-bounded free-text field. The form registers inputs with `setValueAs`
 *  turning "" into null, so an empty optional is stored as the explicit missing state. */
const nullableText = (max: number) => z.string().trim().max(max).nullable();
const requiredText = (max: number, min = 1) => z.string().trim().min(min).max(max);

// The nested schemas are also reused by the deep-edit screens (Leadership editor, Sources & verification
// manager — ADR-0052), so each edge validates against the SAME contract as the Add/Edit form, never a
// re-typed copy. Exported individually for that reuse.
export const officerSchema = z.object({
  id: z.string(),
  role: requiredText(120),
  name: nullableText(120),
  assumedDate: nullableText(40),
  termEnd: nullableText(40),
  sourceId: z.string().nullable(),
});

export const organSchema = z.object({
  id: z.string(),
  name: requiredText(120),
  order: z.number().int().min(0),
});

const electionSchema = z.object({
  id: z.string(),
  year: z.number().int().min(1900).max(2100),
  type: requiredText(120),
  status: z.enum(ELECTION_STATUSES),
  sourceId: z.string().nullable(),
});

const coalitionSchema = z
  .object({
    id: z.string(),
    name: requiredText(200),
    status: z.enum(COALITION_STATUSES),
    partners: z.array(z.string().trim().max(200)).default([]),
    startDate: nullableText(40),
    endDate: nullableText(40),
    description: nullableText(1000),
    sourceId: z.string().nullable(),
  })
  // Active coalitions have no end date; a historical one is distinct and never silently overwritten.
  .refine((c) => c.status === "active" ? c.endDate === null : true, {
    message: "An active coalition cannot have an end date.",
    path: ["endDate"],
  });

export const correctionSchema = z.object({
  id: z.string(),
  at: z.string(),
  note: requiredText(1000),
  by: z.string().nullable(),
});

export const sourceSchema = z.object({
  id: z.string(),
  title: requiredText(200),
  url: z.string().trim().url().max(500).nullable(),
  status: z.enum(SOURCE_STATUSES),
  publicationDate: nullableText(40),
  lastVerifiedDate: nullableText(40),
  addedDate: z.string(),
  correctionHistory: z.array(correctionSchema).default([]),
});

export const partyFormSchema = z.object({
  // Identity
  fullName: requiredText(200, 2),
  commonName: requiredText(200),
  abbreviation: requiredText(20),
  ballotSymbol: nullableText(60),
  logoUrl: z.string().trim().url().max(500).nullable(),
  alternativeNames: z.array(z.string().trim().max(200)).default([]),
  foundingDate: nullableText(40),

  // Registration
  registrationStatus: z.enum(REGISTRATION_STATUSES),
  registrationName: nullableText(200),
  registrationNumber: nullableText(60),
  registeredSince: nullableText(40),
  levelOfOperation: z.enum(LEVELS_OF_OPERATION),
  currentRole: nullableText(100),
  statePresence: z.array(z.string().trim().max(120)).default([]),

  // Ideology & platform — party self-described
  statedPosition: nullableText(500),
  statedPriorities: z.array(z.string().trim().max(200)).default([]),
  issues: z.array(z.string().trim().max(200)).default([]),

  // Leadership
  officers: z.array(officerSchema).default([]),

  // Structure
  organs: z.array(organSchema).default([]),
  stateChapterCount: nullableText(60),
  lgaWardChapters: nullableText(120),
  membershipFigures: nullableText(120),

  // Electoral record
  federalSeats: z.number().int().min(0).max(1000).nullable(),
  stateGovernors: z.number().int().min(0).max(100).nullable(),
  elections: z.array(electionSchema).default([]),
  resultsImportStatus: z.enum(RESULTS_IMPORT_STATUSES),

  // Coalitions
  coalitions: z.array(coalitionSchema).default([]),

  // Sources
  sources: z.array(sourceSchema).default([]),
});

/** What the form holds and the write seam receives. */
export type PartyFormValues = z.infer<typeof partyFormSchema>;
