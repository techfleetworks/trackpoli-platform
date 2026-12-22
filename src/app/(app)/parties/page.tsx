import type { Metadata } from "next";
import { AdminPartyDirectory } from "@/features/parties/admin/AdminPartyDirectory";

export const metadata: Metadata = { title: "Parties · TrackPoli Admin" };

// The admin Party Directory route (Epic 1.5, ADR-0038). Renders within the authenticated admin shell and
// behind the session/active guards from the (app) layout. The client directory loads the rows from the GET
// route and owns live search / filter / sort; the list service + (future) RLS are the real data boundary.
export default function Page() {
  return <AdminPartyDirectory />;
}
