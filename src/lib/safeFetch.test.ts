import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyUrl,
  isBlockedAddress,
  parseIpv4,
  parseIpv6,
  safeFetch,
  DEFAULT_USER_AGENT,
  type Resolver,
  type SafeFetchDeps,
} from "./safeFetch";

// A resolver that always returns the given addresses, whatever the host.
const resolveTo =
  (...ips: string[]): Resolver =>
  async () =>
    ips;

// A fetch stub that returns queued responses in order and records the init of each call.
function queueFetch(responses: Array<{ status: number; location?: string }>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  let i = 0;
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const r = responses[i++] ?? responses[responses.length - 1];
    const headers = new Headers();
    if (r.location) headers.set("location", r.location);
    return new Response(null, { status: r.status, headers });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const okDeps = (over: Partial<SafeFetchDeps> = {}): SafeFetchDeps => ({
  resolve: resolveTo("93.184.216.34"), // example.com, a public address
  fetchImpl: queueFetch([{ status: 200 }]).impl,
  ...over,
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("parseIpv4", () => {
  it("parses dotted quads and rejects non-IPv4", () => {
    expect(parseIpv4("10.0.0.1")).toEqual([10, 0, 0, 1]);
    expect(parseIpv4("256.0.0.1")).toBeNull();
    expect(parseIpv4("10.0.0")).toBeNull();
    expect(parseIpv4("example.com")).toBeNull();
  });
});

describe("parseIpv6", () => {
  it("expands :: and embedded IPv4 tails", () => {
    expect(parseIpv6("::1")).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
    expect(parseIpv6("fe80::1")?.[0]).toBe(0xfe80);
    expect(parseIpv6("::ffff:10.0.0.1")).toEqual([0, 0, 0, 0, 0, 0xffff, (10 << 8) | 0, (0 << 8) | 1]);
    expect(parseIpv6("not-an-ip")).toBeNull();
  });
});

describe("isBlockedAddress", () => {
  it.each([
    ["10.0.0.1"],
    ["10.255.255.255"],
    ["172.16.0.1"],
    ["172.31.255.255"],
    ["192.168.1.1"],
    ["127.0.0.1"],
    ["169.254.169.254"], // cloud metadata endpoint — the classic SSRF target
    ["0.0.0.0"],
  ])("blocks private/loopback/link-local IPv4 %s", (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each([
    ["::1"],
    ["::"],
    ["fc00::1"],
    ["fd12:3456::1"],
    ["fe80::abcd"],
    ["::ffff:10.0.0.1"], // IPv4-mapped
    ["::10.0.0.1"], // IPv4-compatible (deprecated) — must re-check the embedded IPv4
    ["::7f00:1"], // == ::127.0.0.1
  ])("blocks loopback/unique-local/link-local/mapped/compatible IPv6 %s", (ip) => {
    expect(isBlockedAddress(ip)).toBe(true);
  });

  it.each([["8.8.8.8"], ["93.184.216.34"], ["2606:4700:4700::1111"]])(
    "allows public addresses %s",
    (ip) => {
      expect(isBlockedAddress(ip)).toBe(false);
    },
  );

  it("blocks anything it cannot parse as an IP (fail safe)", () => {
    expect(isBlockedAddress("totally-not-an-ip")).toBe(true);
    expect(isBlockedAddress("172.16")).toBe(true);
  });
});

describe("classifyUrl", () => {
  it("requires https and a host", () => {
    expect(classifyUrl("https://example.com/a")).toHaveProperty("url");
    expect(classifyUrl("http://example.com")).toEqual({ reason: "blocked_scheme" });
    expect(classifyUrl("ftp://example.com")).toEqual({ reason: "blocked_scheme" });
    expect(classifyUrl("file:///etc/passwd")).toEqual({ reason: "blocked_scheme" });
    expect(classifyUrl("not a url")).toEqual({ reason: "invalid_url" });
  });
});

describe("safeFetch", () => {
  it("fetches a public https URL and returns the status", async () => {
    const r = await safeFetch("https://example.com/doc", okDeps());
    expect(r).toEqual({ ok: true, status: 200, finalUrl: "https://example.com/doc" });
  });

  it("refuses http (scheme)", async () => {
    const r = await safeFetch("http://example.com", okDeps());
    expect(r).toEqual({ ok: false, reason: "blocked_scheme", detail: "http://example.com" });
  });

  it("refuses a host that resolves to a private address", async () => {
    const r = await safeFetch("https://internal.example", okDeps({ resolve: resolveTo("10.0.0.5") }));
    expect(r).toMatchObject({ ok: false, reason: "blocked_address" });
  });

  it("refuses when ANY resolved address is private (DNS-rebinding / multi-record defence)", async () => {
    const r = await safeFetch(
      "https://evil.example",
      okDeps({ resolve: resolveTo("93.184.216.34", "169.254.169.254") }),
    );
    expect(r).toMatchObject({ ok: false, reason: "blocked_address" });
  });

  it("refuses when the host does not resolve", async () => {
    const r = await safeFetch("https://nope.example", okDeps({ resolve: resolveTo() }));
    expect(r).toMatchObject({ ok: false, reason: "dns_failure" });
  });

  it("follows up to 3 redirects to public https targets", async () => {
    const { impl } = queueFetch([
      { status: 301, location: "https://a.example/" },
      { status: 302, location: "https://b.example/" },
      { status: 307, location: "https://c.example/" },
      { status: 200 },
    ]);
    const r = await safeFetch("https://start.example/", okDeps({ fetchImpl: impl }));
    expect(r).toEqual({ ok: true, status: 200, finalUrl: "https://c.example/" });
  });

  it("refuses a 4th redirect", async () => {
    const { impl } = queueFetch([
      { status: 301, location: "https://a.example/" },
      { status: 301, location: "https://b.example/" },
      { status: 301, location: "https://c.example/" },
      { status: 301, location: "https://d.example/" },
      { status: 200 },
    ]);
    const r = await safeFetch("https://start.example/", okDeps({ fetchImpl: impl }));
    expect(r).toMatchObject({ ok: false, reason: "too_many_redirects" });
  });

  it("re-checks each redirect hop and refuses a redirect to a blocked address", async () => {
    const { impl } = queueFetch([{ status: 302, location: "https://internal.example/" }, { status: 200 }]);
    // First host is public, the redirect target resolves to a private address.
    const resolve: Resolver = async (host) =>
      host === "internal.example" ? ["127.0.0.1"] : ["93.184.216.34"];
    const r = await safeFetch("https://start.example/", okDeps({ fetchImpl: impl, resolve }));
    expect(r).toMatchObject({ ok: false, reason: "blocked_address", detail: "internal.example" });
  });

  it("refuses a redirect to http", async () => {
    const { impl } = queueFetch([{ status: 302, location: "http://downgrade.example/" }, { status: 200 }]);
    const r = await safeFetch("https://start.example/", okDeps({ fetchImpl: impl }));
    expect(r).toMatchObject({ ok: false, reason: "blocked_scheme" });
  });

  it("times out a request that never responds", async () => {
    vi.useFakeTimers();
    const hangingFetch = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("The operation was aborted.", "AbortError")),
        );
      })) as unknown as typeof fetch;
    const p = safeFetch("https://slow.example/", okDeps({ fetchImpl: hangingFetch, timeoutMs: 10_000 }));
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(p).resolves.toMatchObject({ ok: false, reason: "timeout" });
  });

  it("sends HEAD, omits credentials/cookies, and uses the fixed User-Agent", async () => {
    const { impl, calls } = queueFetch([{ status: 200 }]);
    await safeFetch("https://example.com/", okDeps({ fetchImpl: impl }));
    expect(calls).toHaveLength(1);
    const init = calls[0].init;
    expect(init.method).toBe("HEAD");
    expect(init.credentials).toBe("omit");
    expect(init.redirect).toBe("manual");
    const headers = new Headers(init.headers);
    expect(headers.get("user-agent")).toBe(DEFAULT_USER_AGENT);
    expect(headers.has("cookie")).toBe(false);
  });

  it.each([
    ["https://127.0.0.1/", "127.0.0.1"],
    ["https://2130706433/", "2130706433"], // decimal-int form, normalised to 127.0.0.1 by URL
    ["https://0x7f000001/", "0x7f000001"],
    ["https://[::1]/", "[::1]"],
    ["https://[::ffff:10.0.0.1]/", "[::ffff:a00:1]"],
  ])("refuses an IP-literal host that is private/loopback (%s), without resolving", async (url) => {
    // resolver throws if called — proves the literal is vetted directly, not via DNS.
    const resolve: Resolver = async () => {
      throw new Error("resolver must not be called for an IP literal");
    };
    const r = await safeFetch(url, okDeps({ resolve }));
    expect(r).toMatchObject({ ok: false, reason: "blocked_address" });
  });

  it("allows a public IP-literal host without resolving", async () => {
    const resolve: Resolver = async () => {
      throw new Error("resolver must not be called for an IP literal");
    };
    const r = await safeFetch("https://93.184.216.34/", okDeps({ resolve }));
    expect(r).toEqual({ ok: true, status: 200, finalUrl: "https://93.184.216.34/" });
  });

  it("returns a typed result (not an uncaught throw) for a malformed redirect Location", async () => {
    const { impl } = queueFetch([{ status: 302, location: "https://exa mple]/[" }, { status: 200 }]);
    const r = await safeFetch("https://start.example/", okDeps({ fetchImpl: impl }));
    expect(r).toMatchObject({ ok: false, reason: "invalid_url" });
  });

  it("reports a network error distinctly from a timeout", async () => {
    const throwingFetch = (async () => {
      throw new TypeError("connection refused");
    }) as unknown as typeof fetch;
    const r = await safeFetch("https://example.com/", okDeps({ fetchImpl: throwingFetch }));
    expect(r).toMatchObject({ ok: false, reason: "network_error" });
  });
});
