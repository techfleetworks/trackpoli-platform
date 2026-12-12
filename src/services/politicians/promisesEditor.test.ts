import { describe, it, expect } from "vitest";

import {
  emptyPromiseRow,
  validatePromises,
  publishBlockers,
  isPublishable,
  savePromisesDraft,
  type PromiseRow,
} from "./promisesEditor";

function row(overrides: Partial<PromiseRow> = {}): PromiseRow {
  return {
    id: "p1",
    text: "Build 40km of rural roads in the first year.",
    status: "under_way",
    statusRationale: "Two contracts awarded; construction started on one.",
    madeDate: "2023-05-01",
    factOrOpinion: "fact",
    lastCheckedAt: "2026-11-01",
    isUnavailable: false,
    source: { url: "https://example.org/roads", claimDate: "2023-05-02" },
    ...overrides,
  };
}

describe("emptyPromiseRow", () => {
  it("creates a neutral, incomplete row with an injected id", () => {
    const r = emptyPromiseRow(() => "fixed-id");
    expect(r.id).toBe("fixed-id");
    expect(r.text).toBe("");
    expect(r.status).toBe("under_way"); // neutral default, not a claim of success
    expect(r.factOrOpinion).toBe("fact");
    expect(r.isUnavailable).toBe(false);
  });
});

describe("validatePromises", () => {
  it("passes well-formed rows", () => {
    expect(validatePromises([row()])).toEqual({});
  });

  it("requires text on a row that is not marked unavailable", () => {
    expect(validatePromises([row({ id: "x", text: "   " })]).x.text).toBe("required");
  });

  it("does not require text on a row marked unavailable", () => {
    expect(validatePromises([row({ id: "x", text: "", isUnavailable: true })])).toEqual({});
  });

  it("flags a malformed source URL but allows an empty one in a draft", () => {
    expect(validatePromises([row({ id: "x", source: { url: "not-a-url", claimDate: "" } })]).x.source).toBe(
      "bad-url",
    );
    expect(validatePromises([row({ id: "y", source: { url: "", claimDate: "" } })])).toEqual({});
  });

  it("rejects an unsafe source scheme (javascript:/ftp:), accepting only http(s)", () => {
    expect(validatePromises([row({ id: "j", source: { url: "javascript:alert(1)", claimDate: "" } })]).j.source).toBe(
      "bad-url",
    );
    expect(validatePromises([row({ id: "f", source: { url: "ftp://example.org/x", claimDate: "" } })]).f.source).toBe(
      "bad-url",
    );
    expect(validatePromises([row({ id: "h", source: { url: "https://example.org/x", claimDate: "" } })]).h).toBeUndefined();
  });

  it("validates every row independently, keyed by id", () => {
    const errors = validatePromises([row({ id: "a", text: "" }), row({ id: "b" })]);
    expect(errors.a?.text).toBe("required");
    expect(errors.b).toBeUndefined();
  });
});

describe("publishBlockers / isPublishable (§4.5 publish rules)", () => {
  it("a complete, dated-source, available row is publishable", () => {
    expect(publishBlockers(row())).toEqual([]);
    expect(isPublishable(row())).toBe(true);
  });

  it("a row marked unavailable is blocked with a single 'unavailable' reason", () => {
    expect(publishBlockers(row({ isUnavailable: true }))).toEqual(["unavailable"]);
    expect(isPublishable(row({ isUnavailable: true }))).toBe(false);
  });

  it("blocks a row with no source", () => {
    expect(publishBlockers(row({ source: { url: "", claimDate: "" } }))).toContain("no-source");
  });

  it("blocks a row whose source has no claim date (no publish without a DATED source)", () => {
    expect(publishBlockers(row({ source: { url: "https://example.org/x", claimDate: "" } }))).toContain(
      "source-undated",
    );
  });

  it("blocks a row with no text", () => {
    expect(publishBlockers(row({ text: "" }))).toContain("no-text");
  });
});

describe("savePromisesDraft (write seam, no persistence)", () => {
  it("returns invalid with the row errors when a row is malformed", async () => {
    const out = await savePromisesDraft([row({ id: "x", text: "" })]);
    expect(out.status).toBe("invalid");
    if (out.status === "invalid") expect(out.errors.x.text).toBe("required");
  });

  it("returns write-path-pending on clean rows and does NOT persist", async () => {
    const out = await savePromisesDraft([row()]);
    expect(out.status).toBe("write-path-pending");
    if (out.status === "write-path-pending") expect(out.rows).toHaveLength(1);
  });

  it("accepts an empty list (a record may have no promises yet)", async () => {
    const out = await savePromisesDraft([]);
    expect(out.status).toBe("write-path-pending");
  });
});
