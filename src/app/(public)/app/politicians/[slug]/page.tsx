import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublishedPolitician } from "@/services/politicians/publicProfile";
import { PoliticianProfile } from "@/features/public/politicians/PoliticianProfile";

// Public politician profile route (Phase 3 / ADR-0065). Reads the published projection by slug and 404s on
// anything not published — a draft or a verified-but-held record is not in the projection, so it is
// unreachable here, not merely hidden (the no-leak boundary lives at the read seam, ADR-0065).

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const politician = getPublishedPolitician(slug);
  return {
    title: politician ? `${politician.fullName} · TrackPoli` : "Representative · TrackPoli",
    description: politician
      ? `${politician.fullName} — ${politician.office}. Promises, positions and record, each with its source.`
      : undefined,
  };
}

export default async function PoliticianProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const politician = getPublishedPolitician(slug);
  if (!politician) notFound();

  return <PoliticianProfile politician={politician} />;
}
