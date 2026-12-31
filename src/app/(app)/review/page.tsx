import type { Metadata } from "next";

import { requireUser } from "@/features/auth/session";
import { listPoliticians } from "@/services/politicians/listPoliticians";
import { reviewQueue } from "@/services/politicians/reviewWorkspace";
import { ReviewWorkspace } from "@/features/politicians/ReviewWorkspace";

export const metadata: Metadata = { title: "Review · TrackPoli Admin" };

// The reviewer workspace route (§4.12, 6.6). Server component: it enforces a signed-in reviewer (requireUser,
// behind the route-group auth layout too), resolves the awaiting-review queue, and captures the reviewer's
// identity to pass down so each decision is recorded against a name (6.6.1). The decision rules + the deferred
// write path live in the reviewWorkspace service; this page only resolves data and identity.
export default async function Page() {
  const user = await requireUser();
  const queue = reviewQueue(listPoliticians());
  const reviewer = { id: user.id, name: user.display_name ?? user.email ?? "Unknown reviewer" };
  return <ReviewWorkspace records={queue} reviewer={reviewer} />;
}
