import type { Metadata } from "next";

import { HomeScreen } from "@/features/public/HomeScreen";

// Public Home route — /app within the /admin basePath (ADR-0036). Public and unauthenticated: the root
// layout resolves no session for an anonymous visitor and renders normally. This is the landing destination
// of the BottomNav "Home" tab. Design source: brand tokens from Figma design-system file
// 4ktuHgniF8G2HU4Ovzj6gi; consumer screens live in Figma file IuroXSMAJAc3Eis66839gh (no dedicated Home
// frame yet — see HomeScreen).
export const metadata: Metadata = {
  title: "TrackPoli · Political facts in plain language",
  description:
    "Browse Nigeria's political parties, representatives and policies — with a source for every fact.",
};

export default function PublicHomePage() {
  return <HomeScreen />;
}
