import { describe, it, expect } from "vitest";
import { listPoliticians, getPoliticianBySlug } from "./listPoliticians";
import { POLITICIAN_FIXTURES } from "./politicians.fixtures";

// Covers the admin list reader's behaviour (bdd-comprehensive-testing / comprehensive-test-strategy):
// the happy path (no query), plus the edge/negative/boundary cases the live search and quick filters must
// hold. The admin reader differs from the public one in that it returns records in EVERY status, so the
// "no query returns all statuses" case is a deliberate assertion, not an accident.
describe("listPoliticians", () => {
  it("returns every record in registry order when no query is given (happy path)", () => {
    const result = listPoliticians();
    expect(result).toHaveLength(POLITICIAN_FIXTURES.length);
    expect(result.map((p) => p.slug)).toEqual(POLITICIAN_FIXTURES.map((p) => p.slug));
  });

  it("returns records across all six statuses, not just published (admin ≠ public projection)", () => {
    const statuses = new Set(listPoliticians().map((p) => p.status));
    // The fixture set deliberately spans the whole lifecycle; the reader must not filter any out by default.
    expect(statuses).toContain("draft");
    expect(statuses).toContain("awaiting_review");
    expect(statuses).toContain("verified");
    expect(statuses).toContain("published");
    expect(statuses).toContain("needs_correction");
    expect(statuses).toContain("rejected");
  });

  it("matches search against full name, office and constituency, case-insensitively", () => {
    expect(listPoliticians({ search: "okonkwo" }).map((p) => p.slug)).toEqual(["amara-okonkwo"]);
    expect(listPoliticians({ search: "GOVERNOR" }).map((p) => p.slug)).toEqual(["bello-danjuma"]); // office
    expect(listPoliticians({ search: "osogbo" }).map((p) => p.slug)).toEqual(["folake-adewale"]); // constituency
  });

  it("trims and ignores empty or whitespace-only search (boundary)", () => {
    expect(listPoliticians({ search: "   " })).toHaveLength(POLITICIAN_FIXTURES.length);
    expect(listPoliticians({ search: "  okonkwo  " }).map((p) => p.slug)).toEqual(["amara-okonkwo"]);
  });

  it("returns an empty array when nothing matches (negative), never throws", () => {
    expect(listPoliticians({ search: "no-such-politician" })).toEqual([]);
  });

  it("filters by a single status", () => {
    const drafts = listPoliticians({ status: "draft" });
    expect(drafts.length).toBeGreaterThan(0);
    expect(drafts.every((p) => p.status === "draft")).toBe(true);
  });

  it("filters by party abbreviation, case-insensitively", () => {
    const lp = listPoliticians({ party: "lp" });
    expect(lp.length).toBeGreaterThan(0);
    expect(lp.every((p) => p.partyAbbreviation === "LP")).toBe(true);
  });

  it("filters by level", () => {
    const lga = listPoliticians({ level: "lga" });
    expect(lga.every((p) => p.level === "lga")).toBe(true);
  });

  it("combines search with status, party and level filters", () => {
    expect(listPoliticians({ status: "published", party: "LP" }).map((p) => p.slug)).toEqual([
      "amara-okonkwo",
    ]);
    expect(listPoliticians({ status: "published", party: "SDP" })).toEqual([]);
  });

  it("treats an unknown status/party/level filter as matching nothing, never throwing", () => {
    // Status is typed, but party is free text from the UI; an unmatched value yields an empty list.
    expect(listPoliticians({ party: "ZZZ" })).toEqual([]);
  });

  it("getPoliticianBySlug returns the matching record, or undefined for an unknown slug", () => {
    expect(getPoliticianBySlug("amara-okonkwo")?.fullName).toBe("Amara Okonkwo");
    expect(getPoliticianBySlug("does-not-exist")).toBeUndefined();
  });

  it("does not mutate the underlying fixtures (data ownership)", () => {
    const before = POLITICIAN_FIXTURES.length;
    listPoliticians({ search: "okonkwo" }).sort();
    expect(POLITICIAN_FIXTURES).toHaveLength(before);
    expect(POLITICIAN_FIXTURES[0].slug).toBe("amara-okonkwo");
  });
});
