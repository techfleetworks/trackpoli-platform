import type { PoliticianLevel, PoliticianRecord, RecordStatus } from "./politicianTypes";
import { POLITICIAN_FIXTURES } from "./politicians.fixtures";

// The admin Politicians list reader (§4.1). Pure (no React, no DOM — services AGENTS.md), so it runs in
// Node tests and on both the server page and any client view. It reads the admin projection — the fixtures
// now, the Supabase admin view behind the same signature later. Unlike ../parties/listParties (which reads
// only the *published* projection), this reader returns records in EVERY status, because the admin list's
// whole job is to manage drafts and the review queue. Only the facets the list actually drives live here
// (live text search + the status/party/level quick filters); saved views and the full filter sheet
// (P9–P20) land with their own screen, so this does not build facets nothing calls yet.

/** Status quick-filter; `"all"` (the default) returns every status. */
export type StatusFilter = RecordStatus | "all";

/** Party quick-filter by abbreviation (case-insensitive); `"all"` (the default) returns every party. */
export type PartyFilter = string;

/** Level quick-filter; `"all"` (the default) returns every level. */
export type LevelFilter = PoliticianLevel | "all";

export interface PoliticianListQuery {
  /** Free text matched against full name, office and constituency (case-insensitive). */
  readonly search?: string;
  /** Status quick filter; defaults to "all". */
  readonly status?: StatusFilter;
  /** Party abbreviation filter; defaults to "all". */
  readonly party?: PartyFilter;
  /** Level filter; defaults to "all". */
  readonly level?: LevelFilter;
}

function matchesSearch(record: PoliticianRecord, term: string): boolean {
  const haystack = [record.fullName, record.office, record.constituency].join(" ").toLowerCase();
  return haystack.includes(term);
}

/**
 * Filter the admin politician projection for the list. Returns a new array in the registry's default
 * order; callers read `.length` for the result count. An empty/whitespace search matches everything, and
 * every filter defaults to "all", so `listPoliticians()` returns the whole list unchanged.
 */
export function listPoliticians(query: PoliticianListQuery = {}): PoliticianRecord[] {
  const term = (query.search ?? "").trim().toLowerCase();
  const status = query.status ?? "all";
  const party = (query.party ?? "all").trim().toLowerCase();
  const level = query.level ?? "all";

  return POLITICIAN_FIXTURES.filter((record) => {
    if (status !== "all" && record.status !== status) return false;
    if (party !== "all" && record.partyAbbreviation.toLowerCase() !== party) return false;
    if (level !== "all" && record.level !== level) return false;
    if (term.length > 0 && !matchesSearch(record, term)) return false;
    return true;
  });
}

/** Read one record from the admin projection by its slug, or `undefined` when none matches. */
export function getPoliticianBySlug(slug: string): PoliticianRecord | undefined {
  return POLITICIAN_FIXTURES.find((record) => record.slug === slug);
}
