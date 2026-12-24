// Small, pure environment helpers. No framework, no I/O — so they are unit-testable and reusable.
// Reading real env values and building the typed client config belongs to later tasks (P1-06);
// this file only holds the primitives.

import { parseUrl, isHttpProtocol } from "./urlSafety";

/** Require an environment variable to be present and non-empty; throw a clear error otherwise. */
export function requireEnv(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * True only for an absolute http(s) URL — used to validate redirect/base URLs before use. Delegates to the
 * shared URL-safety parser (one parser, one scheme policy; see ADR-0060). Unlike the content-field
 * `isHttpUrl`, this does NOT trim: env/redirect values are configured, not pasted, and must match exactly.
 */
export function isAbsoluteHttpUrl(value: string): boolean {
  const parsed = parseUrl(value);
  return parsed !== undefined && isHttpProtocol(parsed.protocol);
}
