// Validation contract for the Leadership editor (Epic 1.5, ADR-0052), shared by the client form and the
// `saveLeadership` write seam so both edges validate identically (validate-at-the-edge). It reuses the
// officer and organ schemas from the Add/Edit form contract — the SAME rules, never a re-typed copy — so
// leadership edited on its own screen and leadership edited inline on the party form cannot diverge.

import { z } from "zod";

import { officerSchema, organSchema } from "./partyFormSchema";

export const leadershipFormSchema = z.object({
  officers: z.array(officerSchema).default([]),
  organs: z.array(organSchema).default([]),
});

/** What the Leadership editor holds and the write seam receives. */
export type LeadershipFormValues = z.infer<typeof leadershipFormSchema>;
