import { describe, it, expect } from "vitest";

import {
  emptyTimelineRow,
  validateTimeline,
  publishBlockers,
  isPublishable,
  saveTimelineDraft,
  TIMELINE_EVENT_TYPES,
  type TimelineRow,
} from "./timelineEditor";

function row(overrides: Partial<TimelineRow> = {}): TimelineRow {
  return {
    id: "t1",
    whenLabel: "2019",
    whenSort: "2019-03-09",
    type: "election_won",
    event: "Won the gubernatorial election.",
    factOrOpinion: "fact",
    worthChecking: false,
    lastCheckedAt: "2026-11-01",
    source: { url: "https://example.org/result", date: "2019-03-10" },
    ...overrides,
  };
}

describe("emptyTimelineRow", () => {
  it("creates a neutral, incomplete row with an injected id", () => {
    const r = emptyTimelineRow(() => "fixed-id");
    expect(r.id).toBe("fixed-id");
    expect(r.whenLabel).toBe("");
    expect(r.event).toBe("");
    expect(r.type).toBe("other"); // neutral default — the editor picks
    expect(r.factOrOpinion).toBe("fact");
    expect(r.worthChecking).toBe(false);
  });

  it("exposes the full §2 event-type enum", () => {
    expect(TIMELINE_EVENT_TYPES).toEqual([
      "office",
      "election_won",
      "election_lost",
      "party_change",
      "legal_integrity",
      "entered_politics",
      "pre_political",
      "other",
    ]);
  });
});

describe("validateTimeline", () => {
  it("passes a well-formed row", () => {
    expect(validateTimeline([row()])).toEqual({});
  });

  it("requires the when-label and the event description", () => {
    expect(validateTimeline([row({ id: "x", whenLabel: "  " })]).x.whenLabel).toBe("required");
    expect(validateTimeline([row({ id: "y", event: "" })]).y.event).toBe("required");
  });

  it("flags a malformed source URL but allows an empty one in a draft", () => {
    expect(validateTimeline([row({ id: "x", source: { url: "not-a-url", date: "" } })]).x.source).toBe("bad-url");
    expect(validateTimeline([row({ id: "y", source: { url: "", date: "" } })])).toEqual({});
  });

  it("rejects an unsafe source scheme (javascript:/ftp:), accepting only http(s)", () => {
    expect(validateTimeline([row({ id: "j", source: { url: "javascript:alert(1)", date: "" } })]).j.source).toBe(
      "bad-url",
    );
    expect(validateTimeline([row({ id: "f", source: { url: "ftp://example.org/x", date: "" } })]).f.source).toBe(
      "bad-url",
    );
    expect(validateTimeline([row({ id: "h", source: { url: "https://example.org/x", date: "" } })]).h).toBeUndefined();
  });

  it("validates every row independently, keyed by id", () => {
    const errors = validateTimeline([row({ id: "a", event: "" }), row({ id: "b" })]);
    expect(errors.a?.event).toBe("required");
    expect(errors.b).toBeUndefined();
  });
});

describe("publishBlockers / isPublishable (§4.7 publish rules)", () => {
  it("a complete, dated-source row is publishable", () => {
    expect(publishBlockers(row())).toEqual([]);
    expect(isPublishable(row())).toBe(true);
  });

  it("blocks a row with no when-label or no event", () => {
    expect(publishBlockers(row({ whenLabel: "" }))).toContain("no-when");
    expect(publishBlockers(row({ event: "" }))).toContain("no-event");
  });

  it("blocks a row with no source, and one whose source has no date", () => {
    expect(publishBlockers(row({ source: { url: "", date: "" } }))).toContain("no-source");
    expect(publishBlockers(row({ source: { url: "https://example.org/x", date: "" } }))).toContain("source-undated");
  });

  it("does NOT block a 'worth checking' event — it publishes WITH the reader flag", () => {
    expect(publishBlockers(row({ worthChecking: true }))).toEqual([]);
    expect(isPublishable(row({ worthChecking: true }))).toBe(true);
  });
});

describe("saveTimelineDraft (write seam, no persistence)", () => {
  it("returns invalid with the row errors when a row is malformed", async () => {
    const out = await saveTimelineDraft([row({ id: "x", event: "" })]);
    expect(out.status).toBe("invalid");
    if (out.status === "invalid") expect(out.errors.x.event).toBe("required");
  });

  it("returns write-path-pending on clean rows and does NOT persist", async () => {
    const out = await saveTimelineDraft([row()]);
    expect(out.status).toBe("write-path-pending");
    if (out.status === "write-path-pending") expect(out.rows).toHaveLength(1);
  });

  it("accepts an empty list (a record may have no timeline events yet)", async () => {
    const out = await saveTimelineDraft([]);
    expect(out.status).toBe("write-path-pending");
  });
});
