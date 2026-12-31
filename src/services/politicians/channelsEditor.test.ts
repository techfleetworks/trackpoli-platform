import { describe, it, expect } from "vitest";

import {
  emptyChannelRow,
  channelHandleError,
  validateChannels,
  publishBlockers,
  isPublishable,
  isHowWeVerifyProvided,
  saveChannelsDraft,
  CHANNEL_KINDS,
  type ChannelRow,
} from "./channelsEditor";

function channel(overrides: Partial<ChannelRow> = {}): ChannelRow {
  return {
    id: "c1",
    kind: "website",
    handleOrUrl: "https://okonkwo.example.ng",
    verified: true,
    ...overrides,
  };
}

describe("emptyChannelRow", () => {
  it("creates a website channel, unverified, with an injected id", () => {
    const c = emptyChannelRow(() => "fixed-id");
    expect(c.id).toBe("fixed-id");
    expect(c.kind).toBe("website");
    expect(c.handleOrUrl).toBe("");
    expect(c.verified).toBe(false); // nothing is verified until an admin confirms it
  });

  it("exposes the full §2 kind enum", () => {
    expect(CHANNEL_KINDS).toEqual(["website", "x", "facebook", "other"]);
  });
});

describe("channelHandleError (URL safety by kind)", () => {
  it("requires a handle/URL", () => {
    expect(channelHandleError("website", "  ")).toBe("required");
    expect(channelHandleError("x", "")).toBe("required");
  });

  it("a website must be a valid http(s) URL", () => {
    expect(channelHandleError("website", "https://okonkwo.example.ng")).toBeUndefined();
    expect(channelHandleError("website", "okonkwo.example.ng")).toBe("bad-url"); // bare host is not a full URL
    expect(channelHandleError("website", "@okonkwo")).toBe("bad-url");
  });

  it("a social/other kind may be a bare handle", () => {
    expect(channelHandleError("x", "@okonkwo")).toBeUndefined();
    expect(channelHandleError("facebook", "okonkwo.official")).toBeUndefined();
    expect(channelHandleError("other", "WhatsApp: 0800...")).toBeUndefined();
  });

  it("but a social value carrying a URL scheme must be http(s)", () => {
    expect(channelHandleError("x", "https://x.com/okonkwo")).toBeUndefined();
    expect(channelHandleError("x", "javascript:alert(1)")).toBe("bad-url");
    expect(channelHandleError("other", "ftp://example.org/x")).toBe("bad-url");
    expect(channelHandleError("facebook", "data:text/html,hi")).toBe("bad-url");
  });

  it("rejects an obfuscated dangerous scheme (tab/newline/leading-control), which a browser would still execute", () => {
    // A raw-string blocklist would miss these; the URL parser normalizes them to "javascript:" / "data:".
    expect(channelHandleError("x", "java\tscript:alert(1)")).toBe("bad-url");
    expect(channelHandleError("x", "java\nscript:alert(1)")).toBe("bad-url");
    expect(channelHandleError("other", "\u0001javascript:alert(1)")).toBe("bad-url");
    expect(channelHandleError("facebook", "data:\ntext/html,hi")).toBe("bad-url");
  });

  it("still accepts a genuine handle that merely contains a colon", () => {
    expect(channelHandleError("other", "WhatsApp: 0800 123 456")).toBeUndefined();
    expect(channelHandleError("other", "tel:+2348000000000")).toBeUndefined();
  });
});

describe("validateChannels", () => {
  it("passes well-formed channels", () => {
    expect(validateChannels([channel()])).toEqual({});
  });

  it("flags a bad website URL, keyed by id, independently per row", () => {
    const errors = validateChannels([
      channel({ id: "a", handleOrUrl: "not a url" }),
      channel({ id: "b" }),
    ]);
    expect(errors.a?.handleOrUrl).toBe("bad-url");
    expect(errors.b).toBeUndefined();
  });

  it("rejects an unsafe scheme on a social channel", () => {
    expect(validateChannels([channel({ id: "j", kind: "x", handleOrUrl: "javascript:alert(1)" })]).j.handleOrUrl).toBe(
      "bad-url",
    );
  });
});

describe("publishBlockers / isPublishable (§4.8 publish rules)", () => {
  it("a channel with a handle that is verified is publishable", () => {
    expect(publishBlockers(channel())).toEqual([]);
    expect(isPublishable(channel())).toBe(true);
  });

  it("blocks a channel with no handle", () => {
    expect(publishBlockers(channel({ handleOrUrl: "" }))).toContain("no-handle");
  });

  it("blocks an UNVERIFIED channel — an unconfirmed page must not be shown as official", () => {
    expect(publishBlockers(channel({ verified: false }))).toContain("unverified");
    expect(isPublishable(channel({ verified: false }))).toBe(false);
  });
});

describe("isHowWeVerifyProvided", () => {
  it("is true only when the record-level block has content", () => {
    expect(isHowWeVerifyProvided("We confirmed each page against the office’s own site.")).toBe(true);
    expect(isHowWeVerifyProvided("   ")).toBe(false);
    expect(isHowWeVerifyProvided("")).toBe(false);
  });
});

describe("saveChannelsDraft (write seam, no persistence)", () => {
  it("returns invalid with the row errors when a channel is malformed", async () => {
    const out = await saveChannelsDraft({ channels: [channel({ id: "x", handleOrUrl: "" })], howWeVerify: "" });
    expect(out.status).toBe("invalid");
    if (out.status === "invalid") expect(out.errors.x.handleOrUrl).toBe("required");
  });

  it("returns write-path-pending on a clean draft (channels + how-we-verify) and does NOT persist", async () => {
    const out = await saveChannelsDraft({ channels: [channel()], howWeVerify: "Confirmed against the office site." });
    expect(out.status).toBe("write-path-pending");
    if (out.status === "write-path-pending") {
      expect(out.input.channels).toHaveLength(1);
      expect(out.input.howWeVerify).toContain("Confirmed");
    }
  });

  it("accepts an empty draft (a record may have no channels yet)", async () => {
    const out = await saveChannelsDraft({ channels: [], howWeVerify: "" });
    expect(out.status).toBe("write-path-pending");
  });
});
