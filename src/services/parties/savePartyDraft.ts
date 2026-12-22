// Write SEAM for the Add/Edit Party form (Epic 1.5, ADR-0038). It validates the submitted values against
// the shared `partyFormSchema` (the one edge contract) and returns a typed result the form branches on.
//
// IMPORTANT — this does NOT persist anything yet. There is no party table and no edit edge function; the
// real data is imported from INEC later. Keeping this as a pure, framework-free function (rather than a
// no-op POST route + edge stub) avoids building plumbing that does nothing today (pattern-selector: no
// speculative structure) while fixing the exact signature the future write path will keep: the form calls
// `savePartyDraft(values, { slug })` and, when the schema lands, only this function's body changes to a
// route -> edge-function call. Review focuses on the fields and validation, not on persistence.

import { partyFormSchema, type PartyFormValues } from "./partyFormSchema";

export type SavePartyDraftResult =
  | { readonly ok: true; readonly slug: string; readonly mode: "create" | "update" }
  | { readonly ok: false; readonly fieldErrors: Record<string, string>; readonly formError?: string };

/** URL-safe slug from the common name (fallback id generator for a new party). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/**
 * Validate and "save" a party draft. On a validation failure, returns per-field messages keyed by the
 * form field name so the form can show them inline. On success, returns the slug and whether this was a
 * create or an update. Async to match the future route->edge signature; the body is a no-op persistence
 * stub today (see file header).
 */
export async function savePartyDraft(
  values: unknown,
  opts: { slug?: string } = {},
): Promise<SavePartyDraftResult> {
  const parsed = partyFormSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors, formError: "Fix the highlighted fields and try again." };
  }

  const data: PartyFormValues = parsed.data;
  const slug = opts.slug ?? slugify(data.commonName) ?? data.abbreviation.toLowerCase();
  // No persistence yet (fixtures-backed, ADR-0038). The future implementation POSTs to the party edit
  // edge function here and maps its error envelope onto `fieldErrors` / `formError`.
  return { ok: true, slug, mode: opts.slug ? "update" : "create" };
}
