// Promises editor seam (Epic 6 / ADMIN_BUILD_SPEC §4.5, drives public 1.1.3 / Epic 3.1). Pure logic (no
// React/DOM/Node) plus the single async entry point the editor calls. Like the profile edit seam (ADR-0055)
// and the create seam (ADR-0054), the SIGNATURE is the contract: today it validates a set of promise rows and
// returns a draft change-set WITHOUT persisting, and the Phase 2 Supabase body replaces it behind the same
// signature with no caller change. This is the first multi-row claim editor, so it fixes the per-claim trust
// shape the other claim editors (positions, bills, timeline) reuse: each row carries fact/opinion, a last-checked
// date, an is-unavailable mark, and a dated source, with the §4.5 publish rules ("no publish without a dated
// source"; is-unavailable / no-source rows blocked; action is not completion) encoded HERE, not in the view.
// Types live beside the service (services AGENTS.md); the UI depends down onto this, never up.

/** Promise status (§2 `promises.status`). The rubric that decides these is a published editorial definition and
 *  is still an OPEN QUESTION (§8) — the editor captures a `statusRationale` so the call is justified against
 *  whatever rubric lands. "Action is not completion" (Epic 3.1.2): `done` means fulfilled, not merely worked on. */
export type PromiseStatus = "done" | "under_way" | "stuck";

/** Fact-vs-opinion marker carried by every claim (§2 trust layer, §5). Now a shared domain primitive owned by
 *  politicianTypes (one owner per fact) — re-exported here so existing callers keep their import path. */
export type { FactOrOpinion } from "./politicianTypes";
import type { FactOrOpinion } from "./politicianTypes";

/**
 * One promise as the editor edits it. `id` is a client-side row id for this editing session only (the DB id is
 * assigned on the Phase 2 write). `source` is an interim { url, claimDate } pair standing in for the central
 * Sources registry picker (§6b, `source_references`) that replaces free-typed sources in Phase 2 — modelled now
 * only so the "dated source" publish rule has something to check.
 */
export interface PromiseRow {
  readonly id: string;
  readonly text: string;
  readonly status: PromiseStatus;
  readonly statusRationale: string;
  readonly madeDate: string;
  readonly factOrOpinion: FactOrOpinion;
  readonly lastCheckedAt?: string;
  readonly isUnavailable: boolean;
  readonly source: { readonly url: string; readonly claimDate: string };
}

/** Per-row validation errors, keyed by row id then field. A row with no entry is valid. */
export type PromiseRowErrors = Partial<Record<keyof PromiseRow, string>>;
export type PromisesErrors = Readonly<Record<string, PromiseRowErrors>>;

export type SavePromisesResult =
  | { readonly status: "invalid"; readonly errors: PromisesErrors }
  | { readonly status: "write-path-pending"; readonly rows: readonly PromiseRow[] }
  | { readonly status: "error"; readonly message: string };

/** A fresh, empty promise row with a generated client id. Defaults: under_way (neutral, not a claim of success),
 *  fact (the common case; the editor can switch to opinion), not unavailable. Pure apart from the id source,
 *  which is injected so tests are deterministic. */
export function emptyPromiseRow(makeId: () => string = defaultId): PromiseRow {
  return {
    id: makeId(),
    text: "",
    status: "under_way",
    statusRationale: "",
    madeDate: "",
    factOrOpinion: "fact",
    lastCheckedAt: undefined,
    isUnavailable: false,
    source: { url: "", claimDate: "" },
  };
}

let idCounter = 0;
function defaultId(): string {
  idCounter += 1;
  return `promise-${idCounter}`;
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

/**
 * Validate the promise rows. Pure and non-mutating. A row's `text` is the claim itself, so it is always
 * required. A row that carries a `statusRationale` or a source URL must have them well-formed. Empty optional
 * fields are NOT errors here — "not ready to publish" is a separate, softer signal (see `publishReadiness`),
 * because a draft may legitimately be incomplete. Returns a map keyed by row id; an absent id means that row is
 * valid.
 */
export function validatePromises(rows: readonly PromiseRow[]): PromisesErrors {
  const errors: Record<string, PromiseRowErrors> = {};
  for (const row of rows) {
    const rowErrors: PromiseRowErrors = {};
    if (!row.isUnavailable && row.text.trim() === "") {
      rowErrors.text = "required";
    }
    if (row.source.url.trim() !== "" && !isHttpUrl(row.source.url)) {
      rowErrors.source = "bad-url";
    }
    if (Object.keys(rowErrors).length > 0) {
      errors[row.id] = rowErrors;
    }
  }
  return errors;
}

/** Why a row is not ready to publish (empty when ready). The §4.5 publish rules: a row must have claim text, a
 *  dated source (a valid URL AND a claim date), and must not be marked unavailable. A row the editor has marked
 *  unavailable is intentionally withheld, so it is reported as a single "unavailable" reason. Pure. */
export function publishBlockers(row: PromiseRow): readonly string[] {
  if (row.isUnavailable) return ["unavailable"];
  const blockers: string[] = [];
  if (row.text.trim() === "") blockers.push("no-text");
  if (!isHttpUrl(row.source.url)) blockers.push("no-source");
  else if (row.source.claimDate.trim() === "") blockers.push("source-undated");
  return blockers;
}

/** True when the row satisfies every §4.5 publish rule. */
export function isPublishable(row: PromiseRow): boolean {
  return publishBlockers(row).length === 0;
}

/**
 * Save the promise rows as a draft change-set. Async from day one so the Phase 2 DB implementation changes no
 * call site. Validates, and on a clean pass returns `write-path-pending` WITHOUT persisting — saving to Supabase
 * (which re-enters the record into awaiting_review per §1 and writes the audit log) is the Phase 2 write path.
 * It never claims a save occurred. The `error` arm is part of the contract from day one though today's body
 * cannot fail, so the Phase 2 swap needs no caller change.
 */
export async function savePromisesDraft(rows: readonly PromiseRow[]): Promise<SavePromisesResult> {
  const errors = validatePromises(rows);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }
  return { status: "write-path-pending", rows };
}
