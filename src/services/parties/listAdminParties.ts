// Admin party list/detail reader (Epic 1.5, ADR-0038). The GET route delegates here; it never touches the
// data store itself (decisions.md: UI/route -> service -> lib). It reads the party DRAFT — the fixtures for
// now, the Supabase draft tables behind the same signature later — and returns the computed row projection
// (`toAdminPartyRow`, which derives source status + completeness in one place). Auth posture mirrors the
// admins list: a signed-in administrator; when the Supabase tables land, RLS is the real boundary (ADR-0012).
// The typed outcome is what the client branches on for its loading / ready / error / empty states.

import { createServerSupabase } from "@/lib/supabase/server";
import { report } from "@/lib/report";
import type { AdminParty, AdminPartyRow } from "./adminPartyTypes";
import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";
import { toAdminPartyRow } from "./partyProjection";

export type { AdminPartyRow };

export type ListAdminPartiesResult =
  | { readonly outcome: "ok"; readonly parties: AdminPartyRow[] }
  | { readonly outcome: "unauthenticated" }
  | { readonly outcome: "error" };

export type GetAdminPartyResult =
  | { readonly outcome: "ok"; readonly party: AdminParty }
  | { readonly outcome: "unauthenticated" }
  | { readonly outcome: "not-found" }
  | { readonly outcome: "error" };

/** Confirm a signed-in administrator. Returns true when authenticated, false otherwise. */
async function hasAdminSession(): Promise<boolean> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return Boolean(user);
}

/** List every party as a directory row (computed source status + completeness), newest-updated first. */
export async function listAdminParties(): Promise<ListAdminPartiesResult> {
  try {
    if (!(await hasAdminSession())) return { outcome: "unauthenticated" };
    const parties = ADMIN_PARTY_FIXTURES.map(toAdminPartyRow).sort(
      (a, b) => Date.parse(b.lastUpdated) - Date.parse(a.lastUpdated),
    );
    return { outcome: "ok", parties };
  } catch (error) {
    report("warning", "list admin parties failed", {
      reason: error instanceof Error ? error.message : String(error),
    });
    return { outcome: "error" };
  }
}

/** Read one full party draft by slug, for the edit form's prefill. */
export async function getAdminParty(slug: string): Promise<GetAdminPartyResult> {
  try {
    if (!(await hasAdminSession())) return { outcome: "unauthenticated" };
    const party = ADMIN_PARTY_FIXTURES.find((p) => p.slug === slug);
    return party ? { outcome: "ok", party } : { outcome: "not-found" };
  } catch (error) {
    report("warning", "get admin party failed", {
      reason: error instanceof Error ? error.message : String(error),
    });
    return { outcome: "error" };
  }
}
