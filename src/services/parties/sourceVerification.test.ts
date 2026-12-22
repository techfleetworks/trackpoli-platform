import { describe, it, expect } from "vitest";

import type { SourceRecord } from "./adminPartyTypes";
import { applyVerification, appendCorrection } from "./sourceVerification";

const baseSource = (): SourceRecord => ({
  id: "src-1",
  title: "INEC register entry",
  url: "https://inecnigeria.org/",
  status: "needs-review",
  publicationDate: "2023-01-01",
  lastVerifiedDate: null,
  addedDate: "2024-02-02T00:00:00.000Z",
  correctionHistory: [],
});

describe("applyVerification", () => {
  it("stamps the verification date and marks the source official", () => {
    const now = new Date("2026-12-14T10:00:00.000Z");
    const result = applyVerification(baseSource(), now);
    expect(result.status).toBe("official");
    expect(result.lastVerifiedDate).toBe(now.toISOString());
  });

  it("does not mutate the input source", () => {
    const source = baseSource();
    applyVerification(source, new Date("2026-12-14T10:00:00.000Z"));
    expect(source.status).toBe("needs-review");
    expect(source.lastVerifiedDate).toBeNull();
  });

  it("changes nothing else about the source", () => {
    const source = baseSource();
    const result = applyVerification(source);
    expect(result.title).toBe(source.title);
    expect(result.url).toBe(source.url);
    expect(result.publicationDate).toBe(source.publicationDate);
    expect(result.correctionHistory).toBe(source.correctionHistory);
  });
});

describe("appendCorrection — the append-only audit trail", () => {
  it("adds a new entry at the end and preserves prior history in order", () => {
    const now = new Date("2026-12-14T11:00:00.000Z");
    const withOne = appendCorrection(baseSource(), { note: "Fixed the date", by: "editor-a" }, now);
    expect(withOne.correctionHistory).toHaveLength(1);
    const later = new Date("2026-12-15T11:00:00.000Z");
    const withTwo = appendCorrection(withOne, { note: "Clarified the role", by: "editor-b" }, later);
    expect(withTwo.correctionHistory.map((c) => c.note)).toEqual(["Fixed the date", "Clarified the role"]);
    expect(withTwo.correctionHistory[0]).toBe(withOne.correctionHistory[0]);
  });

  it("never mutates or drops the prior history (input untouched)", () => {
    const source = baseSource();
    const result = appendCorrection(source, { note: "A correction" });
    expect(source.correctionHistory).toHaveLength(0);
    expect(result.correctionHistory).toHaveLength(1);
  });

  it("trims the note and defaults attribution to null", () => {
    const result = appendCorrection(baseSource(), { note: "  spacey note  " });
    expect(result.correctionHistory[0].note).toBe("spacey note");
    expect(result.correctionHistory[0].by).toBeNull();
  });

  it("stamps each entry with the supplied time and a non-empty id", () => {
    const now = new Date("2026-12-14T12:00:00.000Z");
    const result = appendCorrection(baseSource(), { note: "n" }, now);
    expect(result.correctionHistory[0].at).toBe(now.toISOString());
    expect(result.correctionHistory[0].id).toBeTruthy();
  });
});
