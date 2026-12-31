import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PoliticianDetail } from "@/features/politicians/PoliticianDetail";
import { getPoliticianBySlug } from "@/services/politicians/listPoliticians";

// The admin politician detail route (Epic 6 / §4.3). The route group's layout already enforces requireUser()
// + an active admin session (../../layout.tsx), so this page assumes an authorised admin caller. It resolves
// the record from the admin projection by slug (the fixture reader now, the Supabase admin view behind the
// same signature later) and 404s on an unknown slug, so a list row is never a dead link. Read-only shell in
// this slice: the grouped-IA navigation + the live Overview; the per-section editors, Sources rail and
// History log are later PRs. Server component — it reads; PoliticianDetail renders the already-resolved record.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const record = getPoliticianBySlug(slug);
  return {
    title: record ? `${record.fullName} · TrackPoli Admin` : "Politician · TrackPoli Admin",
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getPoliticianBySlug(slug);
  if (!record) notFound();

  return <PoliticianDetail record={record} />;
}
