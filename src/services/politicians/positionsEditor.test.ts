import { describe, it, expect } from "vitest";

import {
  emptyPositionRow,
  emptyPositionQuote,
  isSourcedDatedQuote,
  validatePositions,
  publishBlockers,
  isPublishable,
  savePositionsDraft,
  type PositionRow,
  type PositionQuote,
} from "./positionsEditor";

function quote(overrides: Partial<PositionQuote> = {}): PositionQuote {
  return {
    id: "q1",
    quote: "I will make primary healthcare free at the point of use.",
    date: "2023-02-10",
    sourceUrl: "https://example.org/speech",
    ...overrides,
  };
}

function row(overrides: Partial<PositionRow> = {}): PositionRow {
  return {
    id: "pos1",
    issue: "Healthcare funding",
    stancePlain: "Supports free primary healthcare, funded from the state budget.",
    factOrOpinion: "fact",
    noVerifiedPosition: false,
    quotes: [quote()],
    ...overrides,
  };
}

describe("emptyPositionRow / emptyPositionQuote", () => {
  it("creates an incomplete row with one empty quote and injected ids", () => {
    const r = emptyPositionRow(
      () => "fixed-row",
      () => "fixed-quote",
    );
    expect(r.id).toBe("fixed-row");
    expect(r.issue).toBe("");
    expect(r.stancePlain).toBe("");
    expect(r.factOrOpinion).toBe("fact");
    expect(r.noVerifiedPosition).toBe(false);
    expect(r.quotes).toHaveLength(1);
    expect(r.quotes[0].id).toBe("fixed-quote");
    expect(r.quotes[0].quote).toBe("");
  });

  it("emptyPositionQuote is blank with an injected id", () => {
    const q = emptyPositionQuote(() => "qid");
    expect(q).toEqual({ id: "qid", quote: "", date: "", sourceUrl: "" });
  });
});

describe("isSourcedDatedQuote", () => {
  it("is true only when the quote has a valid http(s) URL AND a date", () => {
    expect(isSourcedDatedQuote(quote())).toBe(true);
    expect(isSourcedDatedQuote(quote({ date: "" }))).toBe(false);
    expect(isSourcedDatedQuote(quote({ sourceUrl: "" }))).toBe(false);
    expect(isSourcedDatedQuote(quote({ sourceUrl: "not-a-url" }))).toBe(false);
  });

  it("rejects an unsafe scheme (javascript:/ftp:), accepting only http(s)", () => {
    expect(isSourcedDatedQuote(quote({ sourceUrl: "javascript:alert(1)" }))).toBe(false);
    expect(isSourcedDatedQuote(quote({ sourceUrl: "ftp://example.org/x" }))).toBe(false);
    expect(isSourcedDatedQuote(quote({ sourceUrl: "http://example.org/x" }))).toBe(true);
  });
});

describe("validatePositions", () => {
  it("passes a well-formed row", () => {
    expect(validatePositions([row()])).toEqual({});
  });

  it("always requires the issue", () => {
    expect(validatePositions([row({ id: "x", issue: "   " })]).x.issue).toBe("required");
  });

  it("requires a plain stance unless the row is marked 'no verified position yet'", () => {
    expect(validatePositions([row({ id: "x", stancePlain: "" })]).x.stancePlain).toBe("required");
    expect(
      validatePositions([row({ id: "y", stancePlain: "", noVerifiedPosition: true, quotes: [] })]),
    ).toEqual({});
  });

  it("still requires the issue even when 'no verified position yet' is set", () => {
    expect(
      validatePositions([row({ id: "x", issue: "", noVerifiedPosition: true, quotes: [] })]).x.issue,
    ).toBe("required");
  });

  it("a withheld row with a leftover empty quote still validates (quotes are not required when withheld)", () => {
    // Regression: Add position seeds one empty quote; toggling 'no verified position yet' disables it in the
    // editor, so it must not block the save. Only the identifying issue is required for a withheld row.
    const withheld = row({
      id: "x",
      stancePlain: "",
      noVerifiedPosition: true,
      quotes: [quote({ id: "q0", quote: "", date: "", sourceUrl: "" })],
    });
    expect(validatePositions([withheld])).toEqual({});
  });

  it("requires quote text on every quote row and flags a malformed source URL", () => {
    const errors = validatePositions([
      row({ id: "x", quotes: [quote({ id: "qa", quote: "" }), quote({ id: "qb", sourceUrl: "not-a-url" })] }),
    ]);
    expect(errors.x.quotes?.qa.quote).toBe("required");
    expect(errors.x.quotes?.qb.source).toBe("bad-url");
  });

  it("allows an empty source URL in a draft quote (as long as it has text)", () => {
    expect(validatePositions([row({ quotes: [quote({ sourceUrl: "", date: "" })] })])).toEqual({});
  });

  it("validates every row independently, keyed by id", () => {
    const errors = validatePositions([row({ id: "a", issue: "" }), row({ id: "b" })]);
    expect(errors.a?.issue).toBe("required");
    expect(errors.b).toBeUndefined();
  });
});

describe("publishBlockers / isPublishable (§4.6 publish rules)", () => {
  it("a complete row with a sourced, dated quote is publishable", () => {
    expect(publishBlockers(row())).toEqual([]);
    expect(isPublishable(row())).toBe(true);
  });

  it("a row marked 'no verified position yet' is blocked with a single reason", () => {
    expect(publishBlockers(row({ noVerifiedPosition: true }))).toEqual(["no-verified-position"]);
    expect(isPublishable(row({ noVerifiedPosition: true }))).toBe(false);
  });

  it("blocks a row with no issue or no stance", () => {
    expect(publishBlockers(row({ issue: "" }))).toContain("no-issue");
    expect(publishBlockers(row({ stancePlain: "" }))).toContain("no-stance");
  });

  it("blocks a row with no sourced, dated quote (no publish without a DATED source)", () => {
    expect(publishBlockers(row({ quotes: [quote({ sourceUrl: "" })] }))).toContain("no-sourced-quote");
    expect(publishBlockers(row({ quotes: [quote({ date: "" })] }))).toContain("no-sourced-quote");
    expect(publishBlockers(row({ quotes: [] }))).toContain("no-sourced-quote");
  });
});

describe("savePositionsDraft (write seam, no persistence)", () => {
  it("returns invalid with the row errors when a row is malformed", async () => {
    const out = await savePositionsDraft([row({ id: "x", issue: "" })]);
    expect(out.status).toBe("invalid");
    if (out.status === "invalid") expect(out.errors.x.issue).toBe("required");
  });

  it("returns write-path-pending on clean rows and does NOT persist", async () => {
    const out = await savePositionsDraft([row()]);
    expect(out.status).toBe("write-path-pending");
    if (out.status === "write-path-pending") expect(out.rows).toHaveLength(1);
  });

  it("accepts an empty list (a record may have no positions yet)", async () => {
    const out = await savePositionsDraft([]);
    expect(out.status).toBe("write-path-pending");
  });
});
