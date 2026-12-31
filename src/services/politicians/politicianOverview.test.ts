import { describe, expect, it } from "vitest";

import { deriveNeedsAttention } from "./politicianOverview";
import type { PoliticianRecord } from "./politicianTypes";

// A fully clean, published record: nothing needs attention. Each test clones and perturbs this base so one
// condition is isolated at a time (bdd-comprehensive-testing: happy path + each edge in its own case).
const CLEAN: PoliticianRecord = {
  slug: "clean-record",
  version: 1,
  fullName: "Test Subject",
  pronoun: "they_them",
  office: "Senator, Example Central",
  level: "federal",
  constituency: "Example Central",
  state: "Example",
  partyAbbreviation: "EX",
  partyName: "Example Party",
  status: "published",
  verifiedAt: "2026-12-01T00:00:00Z",
  lastCheckedAt: "2026-12-01",
  publishedAt: "2026-12-01",
  sourceCount: 4,
  hasSourceProblem: false,
  missingFields: [],
  origin: "admin",
};

function make(overrides: Partial<PoliticianRecord>): PoliticianRecord {
  return { ...CLEAN, ...overrides };
}

describe("deriveNeedsAttention", () => {
  it("returns nothing for a clean, published, verified, fully-sourced record (happy path)", () => {
    expect(deriveNeedsAttention(CLEAN)).toEqual([]);
  });

  it("flags a source problem first", () => {
    const items = deriveNeedsAttention(make({ hasSourceProblem: true }));
    expect(items[0]).toEqual({ kind: "source_problem" });
  });

  it("flags no sources when the count is zero", () => {
    const items = deriveNeedsAttention(make({ sourceCount: 0 }));
    expect(items).toContainEqual({ kind: "no_sources" });
  });

  it("flags missing fields and carries the field names", () => {
    const items = deriveNeedsAttention(make({ missingFields: ["office", "state"] }));
    expect(items).toContainEqual({ kind: "missing_fields", fields: ["office", "state"] });
  });

  it("flags a reviewer correction request", () => {
    const items = deriveNeedsAttention(
      make({ status: "needs_correction", verifiedAt: undefined }),
    );
    expect(items).toContainEqual({ kind: "needs_correction" });
  });

  it("flags an unverified record that is still in the verify path", () => {
    const items = deriveNeedsAttention(make({ status: "awaiting_review", verifiedAt: undefined }));
    expect(items).toContainEqual({ kind: "unverified" });
  });

  it("does NOT flag a rejected record as unverified (it is parked, not a task)", () => {
    const items = deriveNeedsAttention(
      make({ status: "rejected", verifiedAt: undefined, sourceCount: 2 }),
    );
    expect(items.some((i) => i.kind === "unverified")).toBe(false);
  });

  it("orders items most-actionable first and lists every live condition", () => {
    const items = deriveNeedsAttention(
      make({
        status: "needs_correction",
        verifiedAt: undefined,
        sourceCount: 0,
        hasSourceProblem: true,
        missingFields: ["office"],
      }),
    );
    expect(items.map((i) => i.kind)).toEqual([
      "source_problem",
      "no_sources",
      "missing_fields",
      "needs_correction",
      "unverified",
    ]);
  });

  it("does not mutate the input record", () => {
    const record = make({ missingFields: ["office"] });
    const snapshot = JSON.stringify(record);
    deriveNeedsAttention(record);
    expect(JSON.stringify(record)).toBe(snapshot);
  });
});
