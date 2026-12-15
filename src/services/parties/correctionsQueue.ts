// Corrections queue — the cross-party editorial work list (Epic 1.5, ADR-0052). A DERIVED read projection
// over the party drafts (same shape as the directory's `toAdminPartyRow`): it never stores a queue, it
// computes one from the sources that still need editorial attention. A source needs attention when its
// status is "needs-review" or "missing" (never "official"); each queue row carries enough to route an
// editor straight to that party's Sources & verification manager. The derivation lives here in the service
// (boundary rule), is pure, and is unit-tested; the fixtures stand in for the Supabase draft until it lands.

import { createServerSupabase } from "@/lib/supabase/server";
import { report } from "@/lib/report";
import type { AdminParty, SourceStatus } from "./adminPartyTypes";
import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";

/** One row of the cross-party corrections queue. A source that still needs editorial attention. */
export interface CorrectionQueueRow {
  readonly partySlug: string;
  readonly partyName: string;
  readonly partyAbbreviation: string;
  readonly sourceId: string;
  readonly sourceTitle: string;
  readonly sourceStatus: SourceStatus;
  /** When an editor last verified the source; null when never. */
  readonly lastVerifiedDate: string | null;
  /** Count of corrections already recorded against the source (audit trail depth). */
  readonly correctionCount: number;
  /** ISO timestamp of the most recent correction, or null when none. */
  readonly lastCorrectionAt: string | null;
}

/** A source needs attention unless its status is "official". The one place that rule is stated. */
export function sourceNeedsAttention(status: SourceStatus): boolean {
  return status !== "official";
}

/**
 * Pure projection: every source across the given parties that still needs attention, as queue rows,
 * ordered worst-first (missing before needs-review) then by party name, so the most urgent gaps sort up.
 */
export function buildCorrectionsQueue(parties: readonly AdminParty[]): CorrectionQueueRow[] {
  const severity: Record<SourceStatus, number> = { missing: 0, "needs-review": 1, official: 2 };
  const rows: CorrectionQueueRow[] = [];
  for (const party of parties) {
    for (const source of party.sources) {
      if (!sourceNeedsAttention(source.status)) continue;
      const history = source.correctionHistory;
      const lastCorrectionAt =
        history.length === 0
          ? null
          : history.reduce((latest, c) => (c.at > latest ? c.at : latest), history[0].at);
      rows.push({
        partySlug: party.slug,
        partyName: party.commonName || party.fullName,
        partyAbbreviation: party.abbreviation,
        sourceId: source.id,
        sourceTitle: source.title,
        sourceStatus: source.status,
        lastVerifiedDate: source.lastVerifiedDate,
        correctionCount: history.length,
        lastCorrectionAt,
      });
    }
  }
  return rows.sort(
    (a, b) =>
      severity[a.sourceStatus] - severity[b.sourceStatus] ||
      a.partyName.localeCompare(b.partyName) ||
      a.sourceTitle.localeCompare(b.sourceTitle),
  );
}

export type ListCorrectionsQueueResult =
  | { readonly outcome: "ok"; readonly rows: CorrectionQueueRow[] }
  | { readonly outcome: "unauthenticated" }
  | { readonly outcome: "error" };

/** Confirm a signed-in administrator. Mirrors `listAdminParties`'s posture (RLS is the real boundary later). */
async function hasAdminSession(): Promise<boolean> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return Boolean(user);
}

/** List the cross-party corrections queue (reads the fixtures draft now, the Supabase draft later). */
export async function listCorrectionsQueue(): Promise<ListCorrectionsQueueResult> {
  try {
    if (!(await hasAdminSession())) return { outcome: "unauthenticated" };
    return { outcome: "ok", rows: buildCorrectionsQueue(ADMIN_PARTY_FIXTURES) };
  } catch (error) {
    report("warning", "list corrections queue failed", {
      reason: error instanceof Error ? error.message : String(error),
    });
    return { outcome: "error" };
  }
}
