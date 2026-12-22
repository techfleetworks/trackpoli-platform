// Pure search / filter / sort for the admin Party Directory (Epic 1.5). Kept out of the component
// (decisions.md boundary rule) and free of any React/DOM/server import, so the client list imports it
// directly and it is unit-tested on its own — the same shape as the public `listParties`. The client loads
// the rows once (via the GET route) and re-derives the visible rows through this function as the editor
// types or changes a facet.

import type {
  AdminPartyRow,
  LevelOfOperation,
  RegistrationStatus,
  SourceStatus,
} from "./adminPartyTypes";

export type RegistrationFacet = "all" | RegistrationStatus;
export type LevelFacet = "all" | LevelOfOperation;
export type SourceFacet = "all" | SourceStatus;
export type AdminPartySort = "recent" | "name" | "completeness";

export interface AdminPartyQuery {
  /** Free text matched against full name, common name, abbreviation (case-insensitive). */
  readonly search?: string;
  readonly registration?: RegistrationFacet;
  readonly level?: LevelFacet;
  readonly sourceStatus?: SourceFacet;
  /** Sort order; defaults to "recent" (most recently updated first). */
  readonly sort?: AdminPartySort;
}

function matchesSearch(row: AdminPartyRow, term: string): boolean {
  const haystack = [row.fullName, row.commonName, row.abbreviation].join(" ").toLowerCase();
  return haystack.includes(term);
}

const SORTERS: Record<AdminPartySort, (a: AdminPartyRow, b: AdminPartyRow) => number> = {
  recent: (a, b) => Date.parse(b.lastUpdated) - Date.parse(a.lastUpdated),
  name: (a, b) => a.commonName.localeCompare(b.commonName),
  completeness: (a, b) => b.dataCompleteness - a.dataCompleteness,
};

/**
 * Filter then sort the directory rows. Returns a NEW array (never mutates the input). An empty/whitespace
 * search matches everything; each facet defaults to "all".
 */
export function filterAdminParties(
  rows: readonly AdminPartyRow[],
  query: AdminPartyQuery = {},
): AdminPartyRow[] {
  const term = (query.search ?? "").trim().toLowerCase();
  const registration = query.registration ?? "all";
  const level = query.level ?? "all";
  const sourceStatus = query.sourceStatus ?? "all";
  const sort = query.sort ?? "recent";

  const filtered = rows.filter((row) => {
    if (registration !== "all" && row.registrationStatus !== registration) return false;
    if (level !== "all" && row.levelOfOperation !== level) return false;
    if (sourceStatus !== "all" && row.sourceStatus !== sourceStatus) return false;
    if (term.length > 0 && !matchesSearch(row, term)) return false;
    return true;
  });

  return filtered.sort(SORTERS[sort]);
}
