import { describe, expect, it } from "vitest";

import { getHomeSummary } from "./getHomeSummary";
import { listParties } from "@/services/parties/listParties";

// Unit tests for the Home projection reader. The service is pure, so these run in Node with no DOM. They pin
// the contract the screen relies on — not the exact copy — so wording can change without churning the test.

describe("getHomeSummary", () => {
  it("marks an area with an href as live and one without as coming-soon", () => {
    const { sections } = getHomeSummary();

    const parties = sections.find((section) => section.key === "parties");
    expect(parties?.status).toBe("live");
    expect(parties?.href).toBe("/app/parties");

    const representatives = sections.find((section) => section.key === "representatives");
    expect(representatives?.status).toBe("coming-soon");
    expect(representatives?.href).toBeUndefined();
  });

  it("every live section carries an href and every coming-soon section omits one", () => {
    for (const section of getHomeSummary().sections) {
      if (section.status === "live") expect(typeof section.href).toBe("string");
      else expect(section.href).toBeUndefined();
    }
  });

  it("reports the registered-party count through the parties projection, not a duplicate", () => {
    const { stats } = getHomeSummary();
    const expected = listParties({ registration: "registered" }).length;

    const stat = stats.find((entry) => entry.key === "registered-parties");
    expect(stat?.value).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });

  it("flags the figures as sample data while they come from the fixture stand-in", () => {
    // Supabase has no public content projection yet, so the counts are fixture-backed. The projection must
    // say so, so the screen can label them "sample" and no one mistakes them for live data.
    expect(getHomeSummary().dataSource).toBe("sample");
  });
});
