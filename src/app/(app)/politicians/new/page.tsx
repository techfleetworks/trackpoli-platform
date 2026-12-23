import type { Metadata } from "next";

import { CreatePolitician } from "@/features/politicians/CreatePolitician";

export const metadata: Metadata = { title: "Add a politician · TrackPoli Admin" };

// The Create politician route (Epic 6 / §4.2). The route group's layout enforces requireUser() + an active
// admin session (../../layout.tsx), so this page assumes an authorised admin caller. The form validates and
// de-duplicates against the admin projection; persisting the draft is the Phase 2 write path (ADR-0054).
export default function Page() {
  return <CreatePolitician />;
}
