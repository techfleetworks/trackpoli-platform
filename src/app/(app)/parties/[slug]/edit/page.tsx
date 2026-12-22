import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PartyForm } from "@/features/parties/admin/PartyForm";
import { getAdminParty } from "@/services/parties/listAdminParties";
import { partyToFormValues } from "@/services/parties/partyFormValues";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getAdminParty(slug);
  return {
    title: result.outcome === "ok" ? `Edit ${result.party.commonName} · TrackPoli Admin` : "Edit party · TrackPoli Admin",
  };
}

// Edit Party route (Epic 1.5, ADR-0038). Loads the party draft by slug from the list service (auth-checked;
// RLS is the real boundary once the tables land) and prefills the form. An unknown slug — or an
// unauthenticated/error outcome, which the layout + middleware already guard — resolves to the 404 screen
// rather than rendering an empty form.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getAdminParty(slug);
  if (result.outcome !== "ok") notFound();
  const party = result.party;
  return (
    <PartyForm
      mode="update"
      slug={party.slug}
      partyName={party.commonName}
      initialValues={partyToFormValues(party)}
    />
  );
}
