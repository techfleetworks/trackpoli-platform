// Write SEAM for the Sources & verification manager (Epic 1.5, ADR-0052). Like `savePartyDraft`, it
// validates the whole sources array against the shared `sourcesFormSchema` and returns a typed result.
// Verification and corrections are applied to the array client-side via the pure helpers in
// `sourceVerification.ts` (so the append-only trail invariant holds in one place), then the whole array is
// saved through this one write path. It does NOT persist yet (no party table / edge function — ADR-0038);
// the signature is the one the future write path keeps, and only this body changes when the schema lands.

import { sourcesFormSchema } from "./sourcesFormSchema";

export type SaveSourcesResult =
  | { readonly ok: true; readonly slug: string }
  | { readonly ok: false; readonly fieldErrors: Record<string, string>; readonly formError?: string };

/**
 * Validate and "save" a party's sources for the given slug. On a validation failure, returns per-field
 * messages keyed by the form field path. Async to match the future route->edge signature; the body is a
 * no-op persistence stub today.
 */
export async function saveSources(
  values: unknown,
  opts: { slug: string },
): Promise<SaveSourcesResult> {
  const parsed = sourcesFormSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors, formError: "Fix the highlighted fields and try again." };
  }
  // No persistence yet (fixtures-backed, ADR-0038/0039). The future implementation POSTs the validated
  // sources to the party-sources edge function here and maps its error envelope onto fieldErrors/formError.
  return { ok: true, slug: opts.slug };
}
