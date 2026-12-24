import type { Metadata } from "next";

import { CsvImport } from "@/features/politicians/CsvImport";

export const metadata: Metadata = { title: "Import · TrackPoli Admin" };

// The admin CSV import screen (Epic 6 / §4.10). The route group's layout already enforces requireUser() + an
// active admin session (../layout.tsx), so this page assumes an authorised admin caller and renders the
// import pipeline. Parsing/validation/de-duplication run in the pure service; committing is the Phase 2 write
// path (ADR-0061), so this slice validates and previews without persisting.
export default function Page() {
  return <CsvImport />;
}
