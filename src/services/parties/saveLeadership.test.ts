import { describe, it, expect } from "vitest";

import { saveLeadership, normaliseOrganOrder } from "./saveLeadership";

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

describe("normaliseOrganOrder", () => {
  it("derives order from array position, honouring an editor reorder with stale order fields", () => {
    // The editor moved the third organ to the top with react-hook-form's `move`, so the array position is
    // its intent while the `order` fields are still the pre-move values. The result must follow the array,
    // not the stale `order` (the old sort-by-order code reverted the move — this is the disconfirming case).
    const reordered = [
      { id: "c", name: "State chapters", order: 2 },
      { id: "a", name: "National Executive Committee", order: 0 },
      { id: "b", name: "National Working Committee", order: 1 },
    ];
    expect(normaliseOrganOrder(reordered)).toEqual([
      { id: "c", name: "State chapters", order: 0 },
      { id: "a", name: "National Executive Committee", order: 1 },
      { id: "b", name: "National Working Committee", order: 2 },
    ]);
  });

  it("produces a dense 0-based sequence from sparse/duplicate incoming order values", () => {
    const sparse = [
      { id: "a", name: "NEC", order: 5 },
      { id: "b", name: "NWC", order: 5 },
      { id: "c", name: "BoT", order: 9 },
    ];
    expect(normaliseOrganOrder(sparse).map((o) => o.order)).toEqual([0, 1, 2]);
  });

  it("does not mutate the input array", () => {
    const input = [{ id: "a", name: "NEC", order: 3 }];
    normaliseOrganOrder(input);
    expect(input[0].order).toBe(3);
  });
});
