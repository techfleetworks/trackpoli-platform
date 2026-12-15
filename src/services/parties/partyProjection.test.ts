import { describe, it, expect } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";
import {
  derivePartySourceStatus,
  isInecVerified,
  computeDataCompleteness,
  toAdminPartyRow,
} from "./partyProjection";

const bySlug = (slug: string) => ADMIN_PARTY_FIXTURES.find((p) => p.slug === slug)!;

describe("derivePartySourceStatus", () => {
  it("is official only when every source is official", () => {
    expect(derivePartySourceStatus(bySlug("apc"))).toBe("official");
    expect(derivePartySourceStatus(bySlug("pdp"))).toBe("official");
  });

  it("is the worst status among the sources", () => {
    expect(derivePartySourceStatus(bySlug("lp"))).toBe("needs-review");
    expect(derivePartySourceStatus(bySlug("apga"))).toBe("needs-review");
  });

  it("is missing when the party has no sources at all", () => {
    expect(derivePartySourceStatus(bySlug("nnpp"))).toBe("missing");
    expect(derivePartySourceStatus(bySlug("sdp"))).toBe("missing");
  });
});

describe("isInecVerified", () => {
  it("is true only for an all-official party", () => {
    expect(isInecVerified(bySlug("apc"))).toBe(true);
    expect(isInecVerified(bySlug("lp"))).toBe(false);
    expect(isInecVerified(bySlug("nnpp"))).toBe(false);
  });
});

describe("computeDataCompleteness", () => {
  it("returns a share in [0, 1]", () => {
    for (const party of ADMIN_PARTY_FIXTURES) {
      const value = computeDataCompleteness(party);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it("scores a richly-populated party higher than a sparse one", () => {
    expect(computeDataCompleteness(bySlug("apc"))).toBeGreaterThan(computeDataCompleteness(bySlug("nnpp")));
    expect(computeDataCompleteness(bySlug("nnpp"))).toBeGreaterThan(0); // statePresence is populated
  });
});

describe("toAdminPartyRow", () => {
  it("includes the computed source status and completeness", () => {
    const row = toAdminPartyRow(bySlug("apc"));
    expect(row.sourceStatus).toBe("official");
    expect(row.dataCompleteness).toBe(computeDataCompleteness(bySlug("apc")));
    expect(row.commonName).toBe("All Progressives Congress");
    expect(row.abbreviation).toBe("APC");
    expect(row.levelOfOperation).toBe("national");
  });
});
