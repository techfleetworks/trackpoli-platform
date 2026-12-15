// Positions editor seam (Epic 6 / ADMIN_BUILD_SPEC §4.6, drives public 1.1.4). Pure logic (no React/DOM/Node)
// plus the single async entry point the editor calls. Like the promises edit seam (ADR-0056), the create seam
// (ADR-0054) and the profile edit seam (ADR-0055), the SIGNATURE is the contract: today it validates a set of
// position rows and returns a draft change-set WITHOUT persisting, and the Phase 2 Supabase body replaces it
// behind the same signature with no caller change.
//
// Positions reuse the per-claim trust shape the promises editor fixed, with one structural difference: a
// position is a NESTED claim. Each position (an `issue` + a plain-language `stancePlain` + a fact/opinion
// marker) carries 0..n sourced, dated QUOTES that evidence it. The §4.6 / §5 publish rule — "no publish
// without a dated source" — therefore means a position needs at least one quote that is both sourced (a valid
// http(s) URL) and dated. The explicit "No verified position yet" toggle (§4.6) is the positions analogue of
// the promises "mark unavailable": it withholds the row from publish and shows publicly as "No verified
// position yet", never blank ("unavailable, not blank", §5). All of this lives HERE, not in the view.
//
// The fact/opinion marker is the shared cross-cutting primitive from politicianTypes (one owner per fact); the
// UI depends down onto this service, never up.

import type { FactOrOpinion } from "./politicianTypes";
// Re-export the shared fact/opinion primitive so the Positions feature layer imports it from its own service
// (owner is politicianTypes — one owner per fact).
export type { FactOrOpinion } from "./politicianTypes";

/**
 * One sourced, dated quote evidencing a position (§4.6 `position_quotes`). `id` is a client-side row id for
 * this editing session only (the DB id is assigned on the Phase 2 write). `sourceUrl` + `date` together are the
 * "dated source" the §5 publish rule checks — modelled now as a flat interim pair standing in for the central
 * Sources registry picker (§6b, `source_references`) that replaces free-typed sources in Phase 2.
 */
export interface PositionQuote {
  readonly id: string;
  readonly quote: string;
  readonly date: string;
  readonly sourceUrl: string;
}

/**
 * One position as the editor edits it. `issue` names the subject (always required — it identifies the row even
 * when there is no verified stance yet). `stancePlain` is the plain-language stance. `noVerifiedPosition` is the
 * explicit §4.6 toggle: when on, the row is intentionally withheld and publishes as "No verified position yet".
 */
export interface PositionRow {
  readonly id: string;
  readonly issue: string;
  readonly stancePlain: string;
  readonly factOrOpinion: FactOrOpinion;
  readonly noVerifiedPosition: boolean;
  readonly quotes: readonly PositionQuote[];
}

/** Per-quote validation errors. A quote with no entry is valid. */
export interface PositionQuoteErrors {
  readonly quote?: string;
  readonly source?: string;
}

/** Per-position validation errors, including a map of its quote errors keyed by quote id. */
export interface PositionRowErrors {
  readonly issue?: string;
  readonly stancePlain?: string;
  readonly quotes?: Readonly<Record<string, PositionQuoteErrors>>;
}

/** Validation errors keyed by position id. A position with no entry is valid. */
export type PositionsErrors = Readonly<Record<string, PositionRowErrors>>;

export type SavePositionsResult =
  | { readonly status: "invalid"; readonly errors: PositionsErrors }
  | { readonly status: "write-path-pending"; readonly rows: readonly PositionRow[] }
  | { readonly status: "error"; readonly message: string };

let quoteIdCounter = 0;
function defaultQuoteId(): string {
  quoteIdCounter += 1;
  return `quote-${quoteIdCounter}`;
}

let positionIdCounter = 0;
function defaultPositionId(): string {
  positionIdCounter += 1;
  return `position-${positionIdCounter}`;
}

/** A fresh, empty quote with a generated client id. Pure apart from the injected id source (deterministic in
 *  tests). */
export function emptyPositionQuote(makeId: () => string = defaultQuoteId): PositionQuote {
  return { id: makeId(), quote: "", date: "", sourceUrl: "" };
}

/** A fresh, empty position row. Defaults: fact (we record what the subject verifiably stated, evidenced by a
 *  sourced quote — see FactOrOpinion), not withheld, no quotes yet. Pure apart from the injected id source. */
export function emptyPositionRow(
  makeId: () => string = defaultPositionId,
  makeQuoteId: () => string = defaultQuoteId,
): PositionRow {
  return {
    id: makeId(),
    issue: "",
    stancePlain: "",
    factOrOpinion: "fact",
    noVerifiedPosition: false,
    quotes: [emptyPositionQuote(makeQuoteId)],
  };
}

/** Whether a URL is an http(s) URL. Parse-guard (an unparseable string is simply not a source), not an error
 *  swallow: the catch records the unparseable outcome instead of bare-returning. */
function isHttpUrl(value: string): boolean {
  let url: URL | undefined;
  try {
    url = new URL(value.trim());
  } catch {
    url = undefined;
  }
  return url !== undefined && (url.protocol === "http:" || url.protocol === "https:");
}

/** A quote is a usable dated source only when it is BOTH sourced (valid http(s) URL) and dated. Pure. */
export function isSourcedDatedQuote(quote: PositionQuote): boolean {
  return isHttpUrl(quote.sourceUrl) && quote.date.trim() !== "";
}

/**
 * Validate the position rows. Pure and non-mutating. `issue` is always required (it identifies the row).
 * `stancePlain` is required unless the row is explicitly withheld as "no verified position yet". A withheld row
 * is intentionally held back, so NONE of its stance or quote content is required — the editor disables that
 * content and it must not block the save (the same way `publishBlockers` short-circuits a withheld row). For a
 * row that is NOT withheld, each quote's text is required (an empty quote row is a user error — remove it) and a
 * non-empty source URL must be a valid http(s) URL. Empty optional fields are NOT errors — "not ready to
 * publish" is the softer signal (see `publishBlockers`), because a draft may legitimately be incomplete.
 * Returns a map keyed by position id; an absent id means that row is valid.
 */
export function validatePositions(rows: readonly PositionRow[]): PositionsErrors {
  const errors: Record<string, PositionRowErrors> = {};
  for (const row of rows) {
    const rowErrors: { issue?: string; stancePlain?: string; quotes?: Record<string, PositionQuoteErrors> } = {};
    if (row.issue.trim() === "") {
      rowErrors.issue = "required";
    }
    // A withheld row requires only its identifying issue; its stance and quotes are disabled in the editor and
    // must not block the save. (publishBlockers withholds the same row with a single reason — keep them in step.)
    if (!row.noVerifiedPosition) {
      if (row.stancePlain.trim() === "") {
        rowErrors.stancePlain = "required";
      }
      const quoteErrors: Record<string, PositionQuoteErrors> = {};
      for (const quote of row.quotes) {
        const qe: { quote?: string; source?: string } = {};
        if (quote.quote.trim() === "") {
          qe.quote = "required";
        }
        if (quote.sourceUrl.trim() !== "" && !isHttpUrl(quote.sourceUrl)) {
          qe.source = "bad-url";
        }
        if (Object.keys(qe).length > 0) {
          quoteErrors[quote.id] = qe;
        }
      }
      if (Object.keys(quoteErrors).length > 0) {
        rowErrors.quotes = quoteErrors;
      }
    }
    if (Object.keys(rowErrors).length > 0) {
      errors[row.id] = rowErrors;
    }
  }
  return errors;
}

/** Why a position is not ready to publish (empty when ready). The §4.6 / §5 publish rules: a row must name an
 *  issue, state a plain stance, and carry at least one sourced AND dated quote. A row withheld as "no verified
 *  position yet" is intentionally held back, so it is reported as a single reason. Pure. */
export function publishBlockers(row: PositionRow): readonly string[] {
  if (row.noVerifiedPosition) return ["no-verified-position"];
  const blockers: string[] = [];
  if (row.issue.trim() === "") blockers.push("no-issue");
  if (row.stancePlain.trim() === "") blockers.push("no-stance");
  if (!row.quotes.some(isSourcedDatedQuote)) blockers.push("no-sourced-quote");
  return blockers;
}

/** True when the position satisfies every §4.6 publish rule. */
export function isPublishable(row: PositionRow): boolean {
  return publishBlockers(row).length === 0;
}

/**
 * Save the position rows as a draft change-set. Async from day one so the Phase 2 DB implementation changes no
 * call site. Validates, and on a clean pass returns `write-path-pending` WITHOUT persisting — saving to Supabase
 * (which re-enters the record into awaiting_review per §1 and writes the audit log) is the Phase 2 write path.
 * It never claims a save occurred. The `error` arm is part of the contract from day one though today's body
 * cannot fail, so the Phase 2 swap needs no caller change.
 */
export async function savePositionsDraft(rows: readonly PositionRow[]): Promise<SavePositionsResult> {
  const errors = validatePositions(rows);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }
  return { status: "write-path-pending", rows };
}
