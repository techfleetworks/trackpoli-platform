// Channels editor seam (Epic 6 / ADMIN_BUILD_SPEC §4.8, drives public 1.1.7 "Official pages"). Pure logic (no
// React/DOM/Node) plus the single async entry point the editor calls. Like the timeline seam (ADR-0058), the
// positions seam (ADR-0057), the promises seam (ADR-0056), the create seam (ADR-0054) and the profile seam
// (ADR-0055), the SIGNATURE is the contract: today it validates a draft and returns a change-set WITHOUT
// persisting, and the Phase 2 Supabase body replaces it behind the same signature with no caller change.
//
// Channels differ from the claim editors in one important way: a channel is NOT a †-trust-layer claim (§2 line
// 58 — no per-channel source / dated-source / fact-opinion). Its trust mechanism is instead (a) an admin-asserted
// `verified` boolean per channel, and (b) a record-level `howWeVerify` prose block (§4.8, 1.1.7) explaining how
// the channels were confirmed. So the §4.8 publish rule here is "verified", not "dated source": an UNVERIFIED
// channel is a needs-attention item (§95) and is blocked from publishing, because showing an unconfirmed page as
// "official" would mislead. URL safety is enforced by kind: a `website` must be a real http(s) URL; a social
// kind may be a handle, but any value carrying a URL scheme must be http(s) (rejects javascript:/data:/ftp:).
//
// All of this is encoded HERE, not in the view; the UI depends down onto this service, never up.

/** The kind of official channel (§2 `channels.kind`). A closed enum; `website` is the default. */
export type ChannelKind = "website" | "x" | "facebook" | "other";

export const CHANNEL_KINDS: readonly ChannelKind[] = ["website", "x", "facebook", "other"];

/**
 * One channel as the editor edits it. `id` is a client-side row id for this editing session only (the DB id is
 * assigned on the Phase 2 write). `handleOrUrl` is the channel's handle (e.g. "@okonkwo") or URL; `verified` is
 * the admin's assertion that the channel genuinely belongs to the subject — it gates publishing.
 */
export interface ChannelRow {
  readonly id: string;
  readonly kind: ChannelKind;
  readonly handleOrUrl: string;
  readonly verified: boolean;
}

/**
 * The editor's full draft: the channel rows PLUS the record-level `howWeVerify` prose block (§4.8, one per
 * record), which explains to readers how the channels were confirmed. The block is prose and may be empty in a
 * draft; `isHowWeVerifyProvided` is the soft publish-readiness signal for it, not a save-blocking error.
 */
export interface ChannelsDraftInput {
  readonly channels: readonly ChannelRow[];
  readonly howWeVerify: string;
}

/** Per-row validation errors, keyed by field. A row with no entry is valid. */
export type ChannelRowErrors = Partial<Record<"handleOrUrl", string>>;
export type ChannelsErrors = Readonly<Record<string, ChannelRowErrors>>;

export type SaveChannelsResult =
  | { readonly status: "invalid"; readonly errors: ChannelsErrors }
  | { readonly status: "write-path-pending"; readonly input: ChannelsDraftInput }
  | { readonly status: "error"; readonly message: string };

let idCounter = 0;
function defaultId(): string {
  idCounter += 1;
  return `channel-${idCounter}`;
}

/** A fresh, empty channel with a generated client id. Defaults: `website` (the most common official channel),
 *  not verified (nothing is trusted until an admin confirms it). Pure apart from the injected id source. */
export function emptyChannelRow(makeId: () => string = defaultId): ChannelRow {
  return { id: makeId(), kind: "website", handleOrUrl: "", verified: false };
}

/** Href schemes that can execute or exfiltrate if a value reaches a rendered link. Rejected for EVERY kind. The
 *  set is detected via the URL parser's normalized `protocol` (below), not a raw-string match, so obfuscation
 *  like "java\tscript:" cannot hide a dangerous scheme. (The Phase-2 public renderer should additionally
 *  linkify only http(s) and render anything else as text — defense in depth.) */
const DANGEROUS_SCHEMES: ReadonlySet<string> = new Set(["javascript:", "data:", "vbscript:"]);

/** Parse a value as a URL and return its normalized protocol + host, or undefined if it is not a URL (a bare
 *  handle like "@okonkwo"). Parse-guard (an unparseable string is simply not a URL), not an error swallow: the
 *  catch records the unparseable outcome instead of bare-returning. Crucially, the WHATWG URL parser strips
 *  ASCII tab/newline/CR and leading control chars exactly as a browser does when resolving an href, so the
 *  scheme we test is the scheme a browser would act on — closing the "java\tscript:" style blocklist bypass. */
function parseUrl(value: string): { readonly protocol: string; readonly host: string } | undefined {
  let url: URL | undefined;
  try {
    url = new URL(value);
  } catch {
    url = undefined;
  }
  return url === undefined ? undefined : { protocol: url.protocol, host: url.host };
}

/**
 * Validate a channel's handle/URL for its kind. A `website` must be a full http(s) URL. A social/other kind may
 * be a bare handle (e.g. "@okonkwo") or a non-authority contact scheme (e.g. "WhatsApp: 0800…", "tel:…"), but a
 * dangerous href scheme (`javascript:`/`data:`/`vbscript:`) is always rejected — detected via the URL parser's
 * normalized protocol so tab/newline/control-char obfuscation cannot hide it — and a value that parses as an
 * authority URL (has a host, e.g. `ftp://…`) must be http(s). Returns a reason code or undefined.
 */
export function channelHandleError(kind: ChannelKind, handleOrUrl: string): "required" | "bad-url" | undefined {
  const value = handleOrUrl.trim();
  if (value === "") return "required";
  const parsed = parseUrl(value);
  const isHttp = parsed !== undefined && (parsed.protocol === "http:" || parsed.protocol === "https:");
  // Dangerous href schemes are rejected for every kind (parser-normalized, so "java\tscript:" cannot hide one).
  if (parsed !== undefined && DANGEROUS_SCHEMES.has(parsed.protocol)) return "bad-url";
  if (kind === "website") {
    return isHttp ? undefined : "bad-url"; // a website must be a real http(s) URL
  }
  // Social/other: a value that parses as an AUTHORITY URL (has a host, e.g. ftp://…) must be http(s); a bare
  // handle or a non-authority contact scheme (tel:/mailto:/whatsapp:) is allowed.
  if (parsed !== undefined && parsed.host !== "" && !isHttp) return "bad-url";
  return undefined;
}

/**
 * Validate the channels. Pure and non-mutating. Returns a map keyed by row id; an absent id means that row is
 * valid. The `howWeVerify` block is prose and is NOT validated here (it is a soft publish-readiness signal, not
 * a save-blocking error).
 */
export function validateChannels(channels: readonly ChannelRow[]): ChannelsErrors {
  const errors: Record<string, ChannelRowErrors> = {};
  for (const channel of channels) {
    const error = channelHandleError(channel.kind, channel.handleOrUrl);
    if (error) {
      errors[channel.id] = { handleOrUrl: error };
    }
  }
  return errors;
}

/** Why a channel is not ready to publish (empty when ready). The §4.8 publish rules: a channel needs a
 *  handle/URL and must be admin-`verified` (an unverified channel is a §95 needs-attention item and must not be
 *  published as "official"). Pure. */
export function publishBlockers(channel: ChannelRow): readonly string[] {
  const blockers: string[] = [];
  if (channel.handleOrUrl.trim() === "") blockers.push("no-handle");
  if (!channel.verified) blockers.push("unverified");
  return blockers;
}

/** True when the channel satisfies every §4.8 publish rule. */
export function isPublishable(channel: ChannelRow): boolean {
  return publishBlockers(channel).length === 0;
}

/** Whether the record-level "How we verify" block has content. A soft publish-readiness signal for the channels
 *  section (1.1.7 pairs the channels with the how-we-verify disclosure), NOT a save-blocking error. Pure. */
export function isHowWeVerifyProvided(howWeVerify: string): boolean {
  return howWeVerify.trim() !== "";
}

/**
 * Save the channels draft as a change-set. Async from day one so the Phase 2 DB implementation changes no call
 * site. Validates the channels, and on a clean pass returns `write-path-pending` WITHOUT persisting — saving to
 * Supabase (which re-enters the record into awaiting_review per §1 and writes the audit log) is the Phase 2
 * write path. It never claims a save occurred. The `error` arm is part of the contract from day one though
 * today's body cannot fail, so the Phase 2 swap needs no caller change.
 */
export async function saveChannelsDraft(input: ChannelsDraftInput): Promise<SaveChannelsResult> {
  const errors = validateChannels(input.channels);
  if (Object.keys(errors).length > 0) {
    return { status: "invalid", errors };
  }
  return { status: "write-path-pending", input };
}
