// Write SEAM for the Leadership editor (Epic 1.5, ADR-0052). Like `savePartyDraft`, it validates the
// submitted officers + organs against the shared `leadershipFormSchema` and returns a typed result the
// form branches on. It does NOT persist yet — there is no party table and no edit edge function (the real
// data is imported from INEC later). Keeping it a pure, framework-free function (not a no-op POST route +
// edge stub) avoids building plumbing that does nothing today; the signature is the one the future write
// path keeps — the form calls `saveLeadership(values, { slug })` and only this body changes when the
// schema lands. Organ display order is normalised here (0-based, dense) so the stored order is canonical.

import { leadershipFormSchema, type LeadershipFormValues } from "./leadershipFormSchema";

export type SaveLeadershipResult =
  | { readonly ok: true; readonly slug: string }
  | { readonly ok: false; readonly fieldErrors: Record<string, string>; readonly formError?: string };

/**
 * Validate and "save" a party's leadership (officers + organs) for the given slug. On a validation
 * failure, returns per-field messages keyed by the form field path so the editor can show them inline.
 * Async to match the future route->edge signature; the body is a no-op persistence stub today.
 */
export async function saveLeadership(
  values: unknown,
  opts: { slug: string },
): Promise<SaveLeadershipResult> {
  const parsed = leadershipFormSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !(key in fieldErrors)) fieldErrors[key] = issue.message;
    }
    return { ok: false, fieldErrors, formError: "Fix the highlighted fields and try again." };
  }
  // Canonical, dense, 0-based organ order regardless of how the editor reordered rows.
  const _normalised: LeadershipFormValues = {
    officers: parsed.data.officers,
    organs: parsed.data.organs
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((organ, index) => ({ ...organ, order: index })),
  };
  // No persistence yet (fixtures-backed, ADR-0038/0039). The future implementation POSTs `_normalised`
  // to the party-leadership edge function here and maps its error envelope onto `fieldErrors`/`formError`.
  void _normalised;
  return { ok: true, slug: opts.slug };
}
