import { describe, expect, it } from "vitest";

import { DEFAULT_ORIGIN, isAiOrigin, isValueOrigin, ORIGINS } from "./recordOrigin";

// The reserved value-origin vocabulary (ADR-0068). The point of the enum over a boolean is that it can
// express "imported" (Phase 6) as well as ai/admin, so the disconfirming cases below prove it is not just a
// renamed ai/not-ai flag.

describe("ValueOrigin vocabulary", () => {
  it("reserves exactly admin, ai, imported with admin as the default", () => {
    expect([...ORIGINS]).toEqual(["admin", "ai", "imported"]);
    expect(DEFAULT_ORIGIN).toBe("admin");
  });

  it("the ✦ badge rule is true only for ai, never for admin or imported", () => {
    expect(isAiOrigin("ai")).toBe(true);
    expect(isAiOrigin("admin")).toBe(false);
    expect(isAiOrigin("imported")).toBe(false);
  });

  it("guards a loosely-typed value: imported is a real origin, a stray string is not", () => {
    expect(isValueOrigin("imported")).toBe(true);
    expect(isValueOrigin("admin")).toBe(true);
    expect(isValueOrigin("robot")).toBe(false);
    expect(isValueOrigin("")).toBe(false);
  });
});
