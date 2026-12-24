import type { Metadata } from "next";
import { PublicPoliticianDirectory } from "@/features/public/politicians/PublicPoliticianDirectory";

// Public Representatives directory route — /app/politicians within the /admin basePath (ADR-0036/0065).
// Public and unauthenticated: the root layout resolves no session for an anonymous visitor and renders
// normally. Reads only the published projection (getPublishedPolitician family), never the admin tables.
export const metadata: Metadata = {
  title: "Representatives · TrackPoli",
  description: "Browse Nigeria's politicians, with a source for every published fact.",
};

export default function PublicPoliticiansPage() {
  return <PublicPoliticianDirectory />;
}
