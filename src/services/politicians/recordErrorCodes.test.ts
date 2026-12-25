import { describe, expect, it } from "vitest";

import { ERROR_CODES, isErrorCode } from "./recordErrorCodes";

// The closed §8.4 error-code set (ADR-0069). The guard's disconfirming case is the point: a stray string
// must NOT be treated as a known failure code, so the browser never shows an unknown code as a sentence.

describe("§8.4 error-code vocabulary", () => {
  it("is a closed set with no duplicates", () => {
    expect(ERROR_CODES.length).toBe(18);
    expect(new Set(ERROR_CODES).size).toBe(ERROR_CODES.length);
  });

  it("includes the lifecycle/transition codes the save and transition seams raise", () => {
    for (const code of ["invalid_transition", "not_authorised", "not_found", "version_conflict"] as const) {
      expect(ERROR_CODES).toContain(code);
    }
  });

  it("guards a loosely-typed value: a real code passes, a stray string does not", () => {
    expect(isErrorCode("not_found")).toBe(true);
    expect(isErrorCode("publish_blocked")).toBe(true);
    expect(isErrorCode("kaboom")).toBe(false);
    expect(isErrorCode("")).toBe(false);
  });
});
