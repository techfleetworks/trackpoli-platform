// GET /admin/api/parties/list — the admin Party Directory data for the client list (Epic 1.5, ADR-0038).
// Thin: it delegates to the `listAdminParties` service, which checks for a signed-in administrator and
// returns the computed directory rows (source status + completeness derived in one place). The typed
// outcome is returned as-is; the client renders the loading / ready / error / empty states from it. When
// the Supabase draft tables land, RLS becomes the real boundary (ADR-0012) and this route is unchanged.

import { NextResponse } from "next/server";
import { listAdminParties } from "@/services/parties/listAdminParties";

export async function GET() {
  return NextResponse.json(await listAdminParties());
}
