import type { Metadata } from "next";

import { CorrectionsQueue } from "@/features/parties/admin/CorrectionsQueue";

export const metadata: Metadata = {
  title: "Corrections queue · TrackPoli Admin",
};

// Corrections queue route (Epic 1.5, ADR-0052). The cross-party editorial work list. The client component
// loads the derived queue from the GET route (auth-checked in the service; RLS is the real boundary once
// the tables land) and renders it with its own loading / ready / error / empty states.
export default function Page() {
  return <CorrectionsQueue />;
}
