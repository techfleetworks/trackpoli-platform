import type { Metadata } from "next";
import { PartyForm } from "@/features/parties/admin/PartyForm";
import { emptyPartyFormValues } from "@/services/parties/partyFormValues";

export const metadata: Metadata = { title: "Add party · TrackPoli Admin" };

// Add Party route (Epic 1.5, ADR-0038). Renders within the authenticated admin shell; the form validates
// through the shared schema and the `savePartyDraft` seam (persistence lands with the Supabase tables).
export default function Page() {
  return <PartyForm mode="create" initialValues={emptyPartyFormValues()} />;
}
