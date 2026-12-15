import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LeadershipEditor } from "@/features/parties/admin/LeadershipEditor";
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
        ? `${result.party.commonName} leadership · TrackPoli Admin`
        : "Leadership · TrackPoli Admin",
  };
}

// Leadership editor route (Epic 1.5, ADR-0052). Loads the party draft by slug (auth-checked; RLS is the
// real boundary once the tables land) and prefills the officers + organs editor, passing the party's
// sources so an officer fact can be linked to the source it comes from. An unknown slug or a non-ok outcome
// resolves to the 404 screen rather than an empty editor.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getAdminParty(slug);
  if (result.outcome !== "ok") notFound();
  const party = result.party;
  return (
    <LeadershipEditor
      slug={party.slug}
      partyName={party.commonName}
      initialValues={{
        officers: party.officers.map((o) => ({ ...o })),
        organs: party.organs.map((o) => ({ ...o })),
      }}
      sourceOptions={party.sources.map((s) => ({ id: s.id, title: s.title }))}
    />
  );
}
