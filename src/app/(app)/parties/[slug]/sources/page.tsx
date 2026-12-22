import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SourcesManager } from "@/features/parties/admin/SourcesManager";
import { getAdminParty } from "@/services/parties/listAdminParties";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getAdminParty(slug);
  return {
    title:
      result.outcome === "ok"
        ? `${result.party.commonName} sources · TrackPoli Admin`
        : "Sources · TrackPoli Admin",
  };
}

// Sources & verification manager route (Epic 1.5, ADR-0052). Loads the party draft by slug (auth-checked;
// RLS is the real boundary once the tables land) and renders the sources + verification manager. An unknown
// slug or a non-ok outcome resolves to the 404 screen rather than an empty manager.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getAdminParty(slug);
  if (result.outcome !== "ok") notFound();
  const party = result.party;
  return <SourcesManager slug={party.slug} partyName={party.commonName} initialSources={party.sources} />;
}
