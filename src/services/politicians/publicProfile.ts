import type { PublicPolitician } from "./publicProfileTypes";
import { PUBLIC_POLITICIAN_FIXTURES } from "./publicProfile.fixtures";

// The public politician read model (Phase 3 / ADR-0065). Pure (no React, no DOM — services AGENTS.md), so
// it runs in Node tests and on the server page. It reads the **published projection** — the fixtures now,
// the Supabase published view behind the same signature later. This is the `getPublishedPolitician(id)`
// that decisions.md ("Public read model") names: "always — public reads the published, cache-friendly
// projection". Unlike ../listPoliticians (the admin reader, every status) this reader only ever returns
// published records, because the projection it reads contains only published records — a non-published
// record is unreachable here by construction, not by a filter a component could forget (ADR-0065).

/** Free-text directory query over the published projection. */
export interface PublicPoliticianQuery {
  /** Matched against full name, office and constituency (case-insensitive). Empty matches everything. */
  readonly search?: string;
}

function matchesSearch(politician: PublicPolitician, term: string): boolean {
  const haystack = [politician.fullName, politician.office, politician.constituency]
    .join(" ")
    .toLowerCase();
  return haystack.includes(term);
}

/**
 * List the published politicians for the public directory. Returns a new array in the projection's default
 * order; callers read `.length` for the result count. An empty/whitespace search matches everything, so
 * `listPublishedPoliticians()` returns the whole published projection unchanged.
 */
export function listPublishedPoliticians(
  query: PublicPoliticianQuery = {},
): PublicPolitician[] {
  const term = (query.search ?? "").trim().toLowerCase();
  return PUBLIC_POLITICIAN_FIXTURES.filter((politician) => {
    if (term.length > 0 && !matchesSearch(politician, term)) return false;
    return true;
  });
}

/**
 * Read one published politician by slug, or `undefined` when none matches. A slug that names a
 * non-published admin record (a draft, or a verified-but-held record) is not in this projection, so it
 * resolves to `undefined` and the route 404s — the public surface cannot reach unpublished work.
 */
export function getPublishedPolitician(slug: string): PublicPolitician | undefined {
  return PUBLIC_POLITICIAN_FIXTURES.find((politician) => politician.slug === slug);
}
