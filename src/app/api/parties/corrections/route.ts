// GET /admin/api/parties/corrections — the cross-party corrections queue for the client work list
// (Epic 1.5, ADR-0052). Thin: it delegates to the `listCorrectionsQueue` service, which checks for a
// signed-in administrator and returns the derived queue rows (sources that still need attention). The
// typed outcome is returned as-is; the client renders loading/ready/error/empty from it. When the Supabase
// draft tables land, RLS becomes the real boundary (ADR-0012) and this route is unchanged.

import { NextResponse } from "next/server";
import { listCorrectionsQueue } from "@/services/parties/correctionsQueue";

export async function GET() {
  return NextResponse.json(await listCorrectionsQueue());
}
