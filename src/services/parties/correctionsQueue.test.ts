import { describe, it, expect } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";
import type { AdminParty, SourceRecord, SourceStatus } from "./adminPartyTypes";
import { buildCorrectionsQueue, sourceNeedsAttention } from "./correctionsQueue";

// Build test parties by cloning a real fixture and overriding only slug/name/sources, so the factory
// cannot drift from the AdminParty shape.
const BASE = ADMIN_PARTY_FIXTURES[0];
function makeParty(slug: string, commonName: string, sources: SourceRecord[]): AdminParty {
  return { ...BASE, slug, commonName, fullName: commonName, abbreviation: slug.toUpperCase(), sources };
}
function src(id: string, status: SourceStatus): SourceRecord {
  return {
    id,
    title: `Source ${id}`,
    url: null,
    status,
    publicationDate: null,
    lastVerifiedDate: null,
    addedDate: "2024-01-01T00:00:00.000Z",
    correctionHistory: [],
  };
}

describe("sourceNeedsAttention", () => {
  it("flags every status except official", () => {
    expect(sourceNeedsAttention("official")).toBe(false);
    expect(sourceNeedsAttention("needs-review")).toBe(true);
    expect(sourceNeedsAttention("missing")).toBe(true);
  });
});

describe("buildCorrectionsQueue", () => {
  it("includes exactly the non-official sources across all parties", () => {
    const expected = ADMIN_PARTY_FIXTURES.flatMap((p) =>
      p.sources.filter((s) => s.status !== "official"),
    ).length;
    const rows = buildCorrectionsQueue(ADMIN_PARTY_FIXTURES);
    expect(rows).toHaveLength(expected);
    expect(rows.every((r) => r.sourceStatus !== "official")).toBe(true);
  });

  it("orders missing before needs-review, then by party name", () => {
    const parties = [
      makeParty("beta", "Beta Party", [src("b1", "needs-review"), src("b2", "missing")]),
      makeParty("alpha", "Alpha Party", [src("a1", "missing")]),
    ];
    const rows = buildCorrectionsQueue(parties);
    expect(rows.map((r) => `${r.partyName}:${r.sourceStatus}`)).toEqual([
      "Alpha Party:missing",
      "Beta Party:missing",
      "Beta Party:needs-review",
    ]);
  });

  it("carries the correction count and the latest correction timestamp", () => {
    const parties = [
      makeParty("p", "P", [
        {
          ...src("s", "needs-review"),
          correctionHistory: [
            { id: "c1", at: "2026-01-01T00:00:00.000Z", note: "first", by: null },
            { id: "c2", at: "2026-03-01T00:00:00.000Z", note: "second", by: "x" },
          ],
        },
      ]),
    ];
    const [row] = buildCorrectionsQueue(parties);
    expect(row.correctionCount).toBe(2);
    expect(row.lastCorrectionAt).toBe("2026-03-01T00:00:00.000Z");
  });

  it("returns an empty queue when every source is official", () => {
    const parties = [makeParty("p", "P", [src("s", "official")])];
    expect(buildCorrectionsQueue(parties)).toHaveLength(0);
  });
});
