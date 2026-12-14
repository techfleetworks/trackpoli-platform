import { describe, it, expect } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";
import { toAdminPartyRow } from "./partyProjection";
import { filterAdminParties } from "./filterAdminParties";

const ROWS = ADMIN_PARTY_FIXTURES.map(toAdminPartyRow);

describe("filterAdminParties — search", () => {
  it("matches name, common name and abbreviation case-insensitively", () => {
    expect(filterAdminParties(ROWS, { search: "labour" }).map((r) => r.abbreviation)).toEqual(["LP"]);
    expect(filterAdminParties(ROWS, { search: "apc" }).map((r) => r.abbreviation)).toEqual(["APC"]);
  });

  it("returns everything for an empty/whitespace search", () => {
    expect(filterAdminParties(ROWS, { search: "   " })).toHaveLength(ROWS.length);
  });
});

describe("filterAdminParties — facets", () => {
  it("filters by registration status", () => {
    const suspended = filterAdminParties(ROWS, { registration: "suspended" });
    expect(suspended.map((r) => r.abbreviation)).toEqual(["SDP"]);
  });

  it("filters by level of operation", () => {
    const regional = filterAdminParties(ROWS, { level: "regional" }).map((r) => r.abbreviation).sort();
    expect(regional).toEqual(["NNPP", "SDP"]);
  });

  it("filters by derived source status", () => {
    const missing = filterAdminParties(ROWS, { sourceStatus: "missing" }).map((r) => r.abbreviation).sort();
    expect(missing).toEqual(["NNPP", "SDP"]);
  });

  it("combines facets with search", () => {
    const result = filterAdminParties(ROWS, { level: "national", registration: "registered", search: "progressives" });
    expect(result.map((r) => r.abbreviation).sort()).toEqual(["APC", "APGA"]);
  });
});

describe("filterAdminParties — sort", () => {
  it("sorts by name A–Z", () => {
    expect(filterAdminParties(ROWS, { sort: "name" })[0].commonName).toBe("All Progressives Congress");
  });

  it("sorts by completeness, most complete first", () => {
    expect(filterAdminParties(ROWS, { sort: "completeness" })[0].abbreviation).toBe("APC");
  });

  it("defaults to most-recently-updated first", () => {
    const recent = filterAdminParties(ROWS);
    expect(recent[0].abbreviation).toBe("APC"); // lastUpdated 2026-11-20, the newest fixture
  });
});

describe("filterAdminParties — purity", () => {
  it("never mutates the input array", () => {
    const snapshot = [...ROWS];
    filterAdminParties(ROWS, { sort: "name", search: "a" });
    expect(ROWS).toEqual(snapshot);
  });
});
