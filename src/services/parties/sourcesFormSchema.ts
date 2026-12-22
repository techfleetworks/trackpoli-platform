// Validation contract for the Sources & verification manager (Epic 1.5, ADR-0052), shared by the client
// manager and the `saveSources` write seam. It reuses the source schema from the Add/Edit form contract
// (same rules, never re-typed), plus a small schema for the add-correction dialog input so a correction
// note is validated at the edge before it is appended to the audit trail.

import { z } from "zod";

import { sourceSchema } from "./partyFormSchema";

export const sourcesFormSchema = z.object({
  sources: z.array(sourceSchema).default([]),
});

/** What the Sources manager holds and the write seam receives. */
export type SourcesFormValues = z.infer<typeof sourcesFormSchema>;

/** The add-correction dialog input: a required, length-bounded note and an optional attribution. */
export const correctionInputSchema = z.object({
  note: z.string().trim().min(1, "A correction note is required.").max(1000),
  by: z.string().trim().max(120).nullable().default(null),
});

export type CorrectionInput = z.infer<typeof correctionInputSchema>;
