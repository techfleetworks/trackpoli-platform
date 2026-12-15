import { describe, it, expect } from "vitest";

import { saveLeadership } from "./saveLeadership";

const officer = () => ({ id: "o1", role: "National Chairman", name: "A. Person", assumedDate: null, termEnd: null, sourceId: null });

describe("saveLeadership", () => {
  it("accepts valid officers and organs", async () => {
    const result = await saveLeadership(
      { officers: [officer()], organs: [{ id: "g1", name: "National Executive Committee", order: 0 }] },
      { slug: "apc" },
    );
    expect(result).toEqual({ ok: true, slug: "apc" });
  });

  it("defaults empty officers and organs to valid empty arrays", async () => {
    const result = await saveLeadership({}, { slug: "apc" });
    expect(result.ok).toBe(true);
  });

  it("rejects an officer with a missing role, keyed to the field path", async () => {
    const result = await saveLeadership({ officers: [{ ...officer(), role: "" }], organs: [] }, { slug: "apc" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors["officers.0.role"]).toBeTruthy();
      expect(result.formError).toBeTruthy();
    }
  });
});
