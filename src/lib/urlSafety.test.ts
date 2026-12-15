import { describe, it, expect } from "vitest";
import { parseUrl, isHttpProtocol, isHttpUrl, DANGEROUS_SCHEMES } from "./urlSafety";

describe("parseUrl", () => {
  it("returns normalized protocol + host for an authority URL", () => {
    expect(parseUrl("https://example.test/admin")).toEqual({ protocol: "https:", host: "example.test" });
    expect(parseUrl("ftp://files.example.test")).toEqual({ protocol: "ftp:", host: "files.example.test" });
  });

  it("returns undefined for a bare handle that is not a URL at all", () => {
    expect(parseUrl("@okonkwo")).toBeUndefined();
    expect(parseUrl("not a url")).toBeUndefined();
    expect(parseUrl("")).toBeUndefined();
  });

  it("reports host as empty for a scheme with no authority (the contact-vs-authority signal)", () => {
    // tel:/mailto:/whatsapp: parse as URLs but carry no host — the empty-host test channels relies on to
    // accept a contact string like "WhatsApp: 0800…" while still rejecting an authority URL like ftp://…
    expect(parseUrl("tel:+2348000000000")?.host).toBe("");
    expect(parseUrl("mailto:press@example.test")?.host).toBe("");
    expect(parseUrl("WhatsApp: 0800 123 456")).toEqual({ protocol: "whatsapp:", host: "" });
  });

  it("tolerates surrounding whitespace (the parser strips it, like a browser)", () => {
    expect(parseUrl("  https://example.test  ")).toEqual({ protocol: "https:", host: "example.test" });
  });

  // Disconfirming / security: the WHATWG parser normalizes tab/newline/control chars the way a browser does,
  // so the NORMALIZED protocol is the scheme a browser would act on. A raw-string blocklist would miss these.
  it("normalizes interior tab/newline/control-char obfuscation to the real scheme", () => {
    expect(parseUrl("java\tscript:alert(1)")?.protocol).toBe("javascript:");
    expect(parseUrl("java\nscript:alert(1)")?.protocol).toBe("javascript:");
    expect(parseUrl("\u0001javascript:alert(1)")?.protocol).toBe("javascript:");
    expect(parseUrl("data:\ntext/html,hi")?.protocol).toBe("data:");
  });
});

describe("isHttpProtocol", () => {
  it("is true only for http: and https:", () => {
    expect(isHttpProtocol("http:")).toBe(true);
    expect(isHttpProtocol("https:")).toBe(true);
  });
  it("is false for every other scheme, dangerous ones included", () => {
    for (const scheme of ["ftp:", "tel:", "mailto:", "javascript:", "data:", "vbscript:", "file:"]) {
      expect(isHttpProtocol(scheme)).toBe(false);
    }
  });
});

describe("isHttpUrl", () => {
  it("accepts absolute http(s) URLs", () => {
    expect(isHttpUrl("https://example.test/path")).toBe(true);
    expect(isHttpUrl("http://localhost:3000/admin")).toBe(true);
  });

  it("trims surrounding whitespace from pasted values", () => {
    expect(isHttpUrl("  https://example.test  ")).toBe(true);
  });

  it("rejects relative paths, bare handles, and empty input", () => {
    expect(isHttpUrl("/admin")).toBe(false);
    expect(isHttpUrl("@okonkwo")).toBe(false);
    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl("   ")).toBe(false);
  });

  it("rejects every non-http(s) scheme by allowlist — no blocklist needed", () => {
    expect(isHttpUrl("ftp://files.example.test")).toBe(false);
    expect(isHttpUrl("tel:+2348000000000")).toBe(false);
    expect(isHttpUrl("file:///etc/passwd")).toBe(false);
  });

  // Disconfirming / security: obfuscated dangerous schemes must NOT slip through the allowlist.
  it("rejects dangerous schemes even when tab/newline/control-char obfuscated", () => {
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("java\tscript:alert(1)")).toBe(false);
    expect(isHttpUrl("java\nscript:alert(1)")).toBe(false);
    expect(isHttpUrl("\u0001javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
  });
});

describe("DANGEROUS_SCHEMES", () => {
  it("covers the executable/exfiltration href schemes, keyed by normalized protocol", () => {
    expect(DANGEROUS_SCHEMES.has("javascript:")).toBe(true);
    expect(DANGEROUS_SCHEMES.has("data:")).toBe(true);
    expect(DANGEROUS_SCHEMES.has("vbscript:")).toBe(true);
    expect(DANGEROUS_SCHEMES.has("https:")).toBe(false);
  });

  it("matches the parser's normalized protocol for obfuscated input", () => {
    const parsed = parseUrl("java\tscript:alert(1)");
    expect(parsed !== undefined && DANGEROUS_SCHEMES.has(parsed.protocol)).toBe(true);
  });
});
