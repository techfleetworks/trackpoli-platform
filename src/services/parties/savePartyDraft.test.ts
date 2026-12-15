import { describe, it, expect } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";
import { partyToFormValues } from "./partyFormValues";
import { savePartyDraft, slugify } from "./savePartyDraft";

const validValues = partyToFormValues(ADMIN_PARTY_FIXTURES.find((p) => p.slug === "apc")!);

describe("slugify", () => {
  it("lower-cases and hyphenates", () => {
    expect(slugify("All Progressives Congress")).toBe("all-progressives-congress");
  });
  it("strips punctuation and trims hyphens", () => {
    expect(slugify("  People's Democratic Party! ")).toBe("people-s-democratic-party");
  });
});

describe("savePartyDraft", () => {
  it("accepts valid values as an update when a slug is supplied", async () => {
    const result = await savePartyDraft(validValues, { slug: "apc" });
    expect(result).toEqual({ ok: true, slug: "apc", mode: "update" });
  });

  it("derives the slug from the common name on create", async () => {
    const result = await savePartyDraft({ ...validValues, commonName: "Fresh Party" });
    expect(result).toEqual({ ok: true, slug: "fresh-party", mode: "create" });
  });

  it("rejects missing required fields with per-field errors", async () => {
    const result = await savePartyDraft({ ...validValues, commonName: "", abbreviation: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.commonName).toBeTruthy();
      expect(result.fieldErrors.abbreviation).toBeTruthy();
      expect(result.formError).toBeTruthy();
    }
  });

  it("rejects an active coalition that carries an end date", async () => {
    const withBadCoalition = {
      ...validValues,
      coalitions: [
        {
          id: "c1",
          name: "Active alliance",
          status: "active" as const,
          partners: [],
          startDate: "2024-01-01",
          endDate: "2025-01-01",
          description: null,
          sourceId: null,
        },
      ],
    };
    const result = await savePartyDraft(withBadCoalition);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["coalitions.0.endDate"]).toBeTruthy();
  });
});
