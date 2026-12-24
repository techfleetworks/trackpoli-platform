// Single owner of URL-safety primitives for user-supplied content fields (admin source URLs, channel handles).
// Pure, no I/O, framework-free — so it is unit-testable and reusable, and so the ONE parser and the ONE scheme
// policy live here. Before this module, five sites each re-implemented the same WHATWG-parse + http(s) check
// (four byte-identical `isHttpUrl` copies across createPolitician/promises/positions/timeline, plus
// `isAbsoluteHttpUrl` in env.ts) and channels carried a sixth, richer variant. Duplicated security logic drifts:
// the channels editor's dangerous-scheme fix (parser-normalized, closing the "java\tscript:" bypass) had to be
// written once and could silently fail to reach the others. Centralizing it means a URL-safety fix is made in
// exactly one place. See ADR-0060.

/** A value's normalized scheme + host, as the WHATWG URL parser resolves them. */
export interface ParsedUrl {
  readonly protocol: string;
  readonly host: string;
}

/**
 * Href schemes that can execute script or exfiltrate data if a value reaches a rendered link. Rejected for
 * every content field. Matched against the parser's NORMALIZED protocol (see `parseUrl`), never a raw-string
 * scan, so obfuscation like "java\tscript:" (an ASCII tab inside the scheme) cannot hide a dangerous scheme —
 * the parser strips the tab and resolves it to "javascript:", exactly as a browser would when acting on the
 * href. (Phase-2 public rendering should additionally linkify only http(s) and render anything else as text —
 * defense in depth.)
 */
export const DANGEROUS_SCHEMES: ReadonlySet<string> = new Set(["javascript:", "data:", "vbscript:"]);

/**
 * Parse a value as a URL, returning its normalized protocol + host, or `undefined` if it is not a URL (a bare
 * handle like "@okonkwo"). This is a parse-guard, NOT an error swallow: `new URL` throws only when the string
 * is not a URL — exactly the "not a URL" outcome we record — so nothing operational is hidden; the result is
 * computed in one place. The WHATWG parser strips ASCII tab/newline/CR and leading/trailing spaces and C0
 * control characters exactly as a browser does when resolving an href, so the scheme returned is the scheme a
 * browser would act on. Two consequences callers depend on: (1) surrounding whitespace is tolerated, so
 * "  https://x  " parses; (2) interior obfuscation like "java\tscript:" normalizes to "javascript:", closing
 * the blocklist bypass. A value with a scheme but no authority (e.g. "tel:+234…", "whatsapp: 0800…") parses
 * with host === "", which the channel-handle check uses to tell a contact scheme from an authority URL.
 */
export function parseUrl(value: string): ParsedUrl | undefined {
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  return url === undefined ? undefined : { protocol: url.protocol, host: url.host };
}

/**
 * True only for an http(s) scheme. This is the safe ALLOWLIST: everything else — every dangerous scheme
 * included — is rejected by construction, so an allowlist caller needs no blocklist to be safe.
 */
export function isHttpProtocol(protocol: string): boolean {
  return protocol === "http:" || protocol === "https:";
}

/**
 * True only when `value` is an absolute http(s) URL. Trims first — the parser also strips surrounding
 * whitespace, so this is belt-and-suspenders that preserves the exact behavior of the four editor copies this
 * replaced. Allowlist semantics: a non-http(s) scheme (including every dangerous scheme) is never accepted, so
 * this alone is a safe source-URL gate.
 */
export function isHttpUrl(value: string): boolean {
  const parsed = parseUrl(value.trim());
  return parsed !== undefined && isHttpProtocol(parsed.protocol);
}
