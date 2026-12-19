// SSRF-safe outbound fetch policy for the Phase 2 source link checker (TP2-11, NFR2-S3; ADR-0074).
//
// Why this exists. The link checker fetches URLs that administrators typed into Source records. An
// attacker who controls a Source URL could otherwise point it at an internal address and use the
// server as a proxy into the private network (SSRF). owasp-secure-coding-bdd (SSRF cheat sheet) requires
// that outbound fetches of user-supplied URLs be constrained to the public internet. This module is the
// ONE owner of that policy: https-only, resolve the host and refuse private / loopback / link-local
// addresses BEFORE connecting, cap redirects (re-checking each hop), time out, send HEAD with no body,
// and never attach cookies or tokens. TP2-11's safe-fetch rules, in one place.
//
// Runtime-agnostic by construction. It uses only URL / AbortController / setTimeout (present in Node,
// Deno and browsers) and takes its DNS resolver and fetch as INJECTED dependencies. That keeps the whole
// policy pure and fully unit-testable without a network, AND lets the Deno `check-source-links` Edge
// Function (TP2-11 deliverable, blocked on deploy) import this exact module rather than re-deriving the
// rule — one owner, no drift. The impure edges (real DNS, real fetch) live in the caller.
//
// What this is NOT. It does not read the response body (HEAD only), does not interpret HTTP status into
// the `link_status` enum (the caller / `record_link_result` does that), and does not touch the §8.4 error
// vocabulary — a refusal here is a link-check outcome, not a user-facing write-path error.

/** Why a fetch was refused or failed. Internal to the checker; the caller maps `ok:false` to a link
 *  failure for `record_link_result`. Distinct from the §8.4 `ErrorCode` set (that is the write path). */
export type SafeFetchFailure =
  | "invalid_url"
  | "blocked_scheme"
  | "blocked_address"
  | "too_many_redirects"
  | "timeout"
  | "dns_failure"
  | "network_error";

export type SafeFetchResult =
  | { readonly ok: true; readonly status: number; readonly finalUrl: string }
  | { readonly ok: false; readonly reason: SafeFetchFailure; readonly detail?: string };

/** Host → resolved IP strings. Injected so the policy is testable without DNS. */
export type Resolver = (host: string) => Promise<readonly string[]>;

export interface SafeFetchDeps {
  /** Resolve a hostname to the addresses it would connect to. Called for EVERY hop (incl. redirects). */
  readonly resolve: Resolver;
  /** The fetch implementation. Defaults to `globalThis.fetch`. Must honour `redirect: "manual"`. */
  readonly fetchImpl?: typeof fetch;
  /** Maximum redirect hops to follow; each hop is re-validated. Default 3 (TP2-11). */
  readonly maxRedirects?: number;
  /** Abort a request that has not responded within this many ms. Default 10_000 (TP2-11). */
  readonly timeoutMs?: number;
  /** A fixed, non-identifying User-Agent. Default below. */
  readonly userAgent?: string;
}

/** TP2-11: "a fixed user agent." Non-identifying; names the checker, not the person or org. */
export const DEFAULT_USER_AGENT = "TrackPoli-LinkCheck/1";
const DEFAULT_MAX_REDIRECTS = 3;
const DEFAULT_TIMEOUT_MS = 10_000;
const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);

// ── Address policy (pure) ──────────────────────────────────────────────────────────────────────────

/** Parse a dotted-quad IPv4 string into four octets, or null if it is not a plain IPv4 literal. */
export function parseIpv4(value: string): readonly number[] | null {
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n > 255) return null;
    octets.push(n);
  }
  return octets;
}

/** Private / loopback / link-local / unspecified IPv4 ranges that must never be fetched (TP2-11). */
function isBlockedIpv4(octets: readonly number[]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8  "this host"
  if (a === 10) return true; // 10.0.0.0/8  private
  if (a === 127) return true; // 127.0.0.0/8  loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16  link-local
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12  private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16  private
  return false;
}

/** Expand an IPv6 literal to its eight 16-bit groups, handling "::" and an embedded IPv4 tail
 *  (e.g. ::ffff:10.0.0.1). Returns null for anything that is not a valid IPv6 literal. */
export function parseIpv6(value: string): readonly number[] | null {
  let text = value.trim();
  if (text.startsWith("[") && text.endsWith("]")) text = text.slice(1, -1);
  if (text.includes("%")) text = text.slice(0, text.indexOf("%")); // drop zone id
  if (!text.includes(":")) return null;

  // An embedded IPv4 tail contributes two 16-bit groups.
  let tailGroups: number[] = [];
  const lastColon = text.lastIndexOf(":");
  const tail = text.slice(lastColon + 1);
  if (tail.includes(".")) {
    const v4 = parseIpv4(tail);
    if (!v4) return null;
    tailGroups = [(v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]];
    text = text.slice(0, lastColon + 1) + "0:0"; // placeholder two groups, replaced below
  }

  const halves = text.split("::");
  if (halves.length > 2) return null;

  const toGroups = (segment: string): number[] | null => {
    if (segment === "") return [];
    const out: number[] = [];
    for (const part of segment.split(":")) {
      if (!/^[0-9a-fA-F]{1,4}$/.test(part)) return null;
      out.push(parseInt(part, 16));
    }
    return out;
  };

  const head = toGroups(halves[0]);
  const after = toGroups(halves.length === 2 ? halves[1] : "");
  if (head === null || after === null) return null;

  let groups: number[];
  if (halves.length === 2) {
    const fill = 8 - head.length - after.length;
    if (fill < 0) return null;
    groups = [...head, ...Array(fill).fill(0), ...after];
  } else {
    groups = head;
  }
  // Replace the two placeholder groups with the embedded IPv4, if any.
  if (tailGroups.length === 2) {
    if (groups.length !== 8) return null;
    groups = [...groups.slice(0, 6), ...tailGroups];
  }
  return groups.length === 8 ? groups : null;
}

/** Loopback / unspecified / unique-local / link-local IPv6, plus IPv4-mapped addresses re-checked
 *  against the IPv4 rules (so ::ffff:10.0.0.1 is blocked exactly like 10.0.0.1). */
function isBlockedIpv6(groups: readonly number[]): boolean {
  const allZeroExceptLast = groups.slice(0, 7).every((g) => g === 0);
  if (allZeroExceptLast && groups[7] === 1) return true; // ::1  loopback
  if (groups.every((g) => g === 0)) return true; // ::  unspecified
  const first = groups[0];
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7  unique local (fc00–fdff)
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10  link-local
  // IPv4-mapped ::ffff:a.b.c.d → re-check the embedded IPv4.
  const isMapped = groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff;
  if (isMapped) {
    const v4 = [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff];
    return isBlockedIpv4(v4);
  }
  // IPv4-compatible ::a.b.c.d (deprecated) → re-check the embedded IPv4 too, so ::10.0.0.1 is blocked
  // like 10.0.0.1. Reached only after :: and ::1 above returned, so groups[0..5] are all zero here.
  const isV4Compatible = groups.slice(0, 6).every((g) => g === 0);
  if (isV4Compatible) {
    const v4 = [groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff];
    return isBlockedIpv4(v4);
  }
  return false;
}

/** Whether a resolved IP literal must never be connected to. Unparseable input is blocked (fail safe). */
export function isBlockedAddress(ip: string): boolean {
  const v4 = parseIpv4(ip);
  if (v4) return isBlockedIpv4(v4);
  const v6 = parseIpv6(ip);
  if (v6) return isBlockedIpv6(v6);
  return true; // not a recognisable IP literal → refuse rather than risk it
}

// ── URL policy (pure) ──────────────────────────────────────────────────────────────────────────────

/** Parse and require https. Returns the URL, or a typed refusal reason. http (and every other scheme)
 *  is refused: TP2-11 "stored links accept only http and https" is the save-time rule; the checker is
 *  stricter and fetches over https only. */
export function classifyUrl(raw: string): { readonly url: URL } | { readonly reason: SafeFetchFailure } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { reason: "invalid_url" };
  }
  if (url.protocol !== "https:") return { reason: "blocked_scheme" };
  if (!url.hostname) return { reason: "invalid_url" };
  return { url };
}

// ── Orchestrator ─────────────────────────────────────────────────────────────────────────────────

/**
 * Fetch `rawUrl` under the full safe-fetch policy and return the final status, or a typed refusal.
 * Every hop (the original URL and each redirect target) is re-validated: https-only, host resolved,
 * and refused if ANY resolved address is private/loopback/link-local (a defence against DNS rebinding
 * and multi-record hosts). HEAD only, no body read, no cookies/credentials, a fixed User-Agent, and a
 * hard timeout. Pure given its injected `resolve`/`fetchImpl`, so the whole matrix is unit-testable.
 */
export async function safeFetch(rawUrl: string, deps: SafeFetchDeps): Promise<SafeFetchResult> {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;
  const maxRedirects = deps.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const userAgent = deps.userAgent ?? DEFAULT_USER_AGENT;

  let current = rawUrl;
  let redirects = 0;

  // Follow redirects manually so each hop is re-validated before we connect to it.
  // Bounded by maxRedirects + 1 iterations (the final, non-redirect response).
  for (let hop = 0; hop <= maxRedirects + 1; hop++) {
    const classified = classifyUrl(current);
    if ("reason" in classified) return { ok: false, reason: classified.reason, detail: current };
    const { url } = classified;

    // If the host is itself an IP literal, vet it directly and skip DNS — never trust the injected
    // resolver's handling of a literal. url.hostname wraps an IPv6 literal in [brackets]; strip them.
    const host = url.hostname;
    const literal = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
    const isIpLiteral = parseIpv4(literal) !== null || parseIpv6(literal) !== null;

    let addresses: readonly string[];
    if (isIpLiteral) {
      addresses = [literal];
    } else {
      try {
        addresses = await deps.resolve(host);
      } catch {
        return { ok: false, reason: "dns_failure", detail: host };
      }
      if (addresses.length === 0) return { ok: false, reason: "dns_failure", detail: host };
    }
    if (addresses.some(isBlockedAddress)) {
      return { ok: false, reason: "blocked_address", detail: host };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response: Response;
    try {
      response = await fetchImpl(url.toString(), {
        method: "HEAD",
        redirect: "manual",
        credentials: "omit",
        signal: controller.signal,
        headers: { "user-agent": userAgent },
      });
    } catch {
      return {
        ok: false,
        reason: controller.signal.aborted ? "timeout" : "network_error",
        detail: url.hostname,
      };
    } finally {
      clearTimeout(timer);
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      const location = response.headers.get("location");
      if (!location) return { ok: true, status: response.status, finalUrl: url.toString() };
      redirects++;
      if (redirects > maxRedirects) return { ok: false, reason: "too_many_redirects", detail: current };
      // The Location is attacker-influenced; a malformed one must stay a typed result, not an uncaught throw.
      try {
        current = new URL(location, url).toString(); // resolve relative redirects; re-validated next hop
      } catch {
        return { ok: false, reason: "invalid_url", detail: location };
      }
      continue;
    }

    return { ok: true, status: response.status, finalUrl: url.toString() };
  }

  return { ok: false, reason: "too_many_redirects", detail: current };
}
