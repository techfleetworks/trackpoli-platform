// Launch gate for the public consumer surface (ADR-0037, release-deployment-safety). "Deployment is not
// release": the public Party screens are deployed with the rest of the app, but whether they are RELEASED to
// visitors is a separate decision owned by this one server-side flag, so the user-facing app can be switched
// on — and instantly back off (a kill switch) — at go-live by an environment change alone, with no rebuild
// and no code change. The flag's owner is TrackPoli engineering; its expiry is ADR-0036 follow-up #1 (the
// public app gets its own host/subdomain), after which the whole gate is removed.
//
// Server-only (NOT a NEXT_PUBLIC_* var): the browser never reads it. The gate runs server-side in the
// (public) route-group layout, and the edge middleware treats the /app surface as public regardless, so a
// pre-launch request resolves the route but the layout returns 404. Fail-CLOSED (owasp-secure-coding-bdd):
// only the exact string "true" releases the surface; unset, "", "false", "1", "TRUE" or any other value
// leaves it OFF, so a misconfiguration keeps the unfinished surface hidden rather than exposing it. Reading
// is kept pure (resolvePublicAppEnabled takes an env bag) so it is unit-testable and runs unchanged in the
// edge middleware and the server layout — one source of truth, mirroring src/lib/config.ts.

type EnvBag = Record<string, string | undefined>;

/** The env var that releases the public consumer app. Server-only; set to "true" at go-live (ADR-0037). */
export const PUBLIC_APP_ENABLED_KEY = "PUBLIC_APP_ENABLED";

/**
 * Resolve whether the public consumer surface is released (pure). Only the exact string "true" enables it;
 * everything else — unset, empty, "false", "1", "TRUE", a stray value — resolves to false, so the gate fails
 * closed and an unfinished surface is never exposed by a misconfiguration.
 */
export function resolvePublicAppEnabled(env: EnvBag): boolean {
  return env[PUBLIC_APP_ENABLED_KEY] === "true";
}

/** Whether the public consumer surface is released for this process, read from the real environment. */
export function publicAppEnabled(): boolean {
  return resolvePublicAppEnabled(process.env);
}
