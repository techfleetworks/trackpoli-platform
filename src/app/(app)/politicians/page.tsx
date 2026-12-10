import type { Metadata } from "next";

import { PoliticiansList } from "@/features/politicians/PoliticiansList";

export const metadata: Metadata = { title: "Politicians · TrackPoli Admin" };

// The admin Politicians list (Epic 6 / §4.1). The route group's layout already enforces requireUser() +
// an active admin session (../layout.tsx), so this page assumes an authorised admin caller and renders the
// list. Read-only in this slice; the create/edit/review flows arrive in their own tickets.
export default function Page() {
  return <PoliticiansList />;
}
