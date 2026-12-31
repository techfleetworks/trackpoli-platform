import { describe, expect, it } from "vitest";

import { isVerified } from "./recordVerification";

// Verification axis derived read (ADR-0077). Enumerated per bdd-comprehensive-testing: the happy path plus
// every edge — never verified (undefined and null), and a malformed timestamp. The freshness/expiry window is
// deferred policy (ADR-0077 Consequences), so "verified" is currently `verified_at IS NOT NULL`.
describe("isVerified", () => {
  it("is false when the record was never verified (undefined)", () => {
    expect(isVerified(undefined)).toBe(false);
  });

  it("is false when the timestamp is null (a DB verified_at passed straight through)", () => {
    expect(isVerified(null)).toBe(false);
  });

  it("is true for any record carrying a verification timestamp", () => {
    expect(isVerified("2026-12-05T09:30:00Z")).toBe(true);
  });

  it("is false for a malformed timestamp rather than throwing (defensive against bad backend data)", () => {
    expect(isVerified("not-a-date")).toBe(false);
  });
});
