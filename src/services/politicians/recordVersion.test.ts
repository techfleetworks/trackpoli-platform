import { describe, expect, it } from "vitest";

import { hasVersionConflict, nextVersion, versionConflict } from "./recordVersion";

// The optimistic-locking rule (ADR-0067). The disconfirming case is the point: a save against a stale
// version MUST be detected as a conflict, so nothing is silently overwritten.

describe("hasVersionConflict", () => {
  it("is false when the version the screen read is the latest stored version", () => {
    expect(hasVersionConflict(4, 4)).toBe(false);
  });

  it("is true when another write bumped the version since the screen read it", () => {
    expect(hasVersionConflict(4, 5)).toBe(true);
    expect(hasVersionConflict(4, 99)).toBe(true);
  });

  it("is true even when the screen's version is somehow ahead (any mismatch is a conflict)", () => {
    expect(hasVersionConflict(6, 5)).toBe(true);
  });
});

describe("nextVersion", () => {
  it("bumps exactly one on a successful write", () => {
    expect(nextVersion(4)).toBe(5);
    expect(nextVersion(0)).toBe(1);
  });
});

describe("versionConflict", () => {
  it("carries both versions so the prompt can reload at the latest", () => {
    expect(versionConflict(4, 5)).toEqual({
      status: "version_conflict",
      baseVersion: 4,
      latestVersion: 5,
    });
  });
});
