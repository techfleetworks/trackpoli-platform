import { describe, it, expect } from "vitest";

import type { SourceRecord } from "./adminPartyTypes";
import { saveSources } from "./saveSources";
import { correctionInputSchema } from "./sourcesFormSchema";

const source = (over: Partial<SourceRecord> = {}): SourceRecord => ({
  id: "s1",
  title: "INEC register entry",
  url: "https://inecnigeria.org/",
  status: "official",
  publicationDate: null,
  lastVerifiedDate: null,
  addedDate: "2024-01-01T00:00:00.000Z",
  correctionHistory: [],
  ...over,
});

describe("saveSources", () => {
  it("accepts a valid sources array", async () => {
    const result = await saveSources({ sources: [source()] }, { slug: "apc" });
    expect(result).toEqual({ ok: true, slug: "apc" });
  });

  it("defaults a missing sources array to valid empty", async () => {
    const result = await saveSources({}, { slug: "apc" });
    expect(result.ok).toBe(true);
  });

  it("rejects a source with an empty title, keyed to the field path", async () => {
    const result = await saveSources({ sources: [source({ title: "" })] }, { slug: "apc" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["sources.0.title"]).toBeTruthy();
  });

  it("rejects a source with a malformed url", async () => {
    const result = await saveSources({ sources: [source({ url: "not-a-url" })] }, { slug: "apc" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors["sources.0.url"]).toBeTruthy();
  });
});

describe("correctionInputSchema", () => {
  it("requires a non-empty note", () => {
    expect(correctionInputSchema.safeParse({ note: "" }).success).toBe(false);
    expect(correctionInputSchema.safeParse({ note: "   " }).success).toBe(false);
  });

  it("accepts a note and defaults attribution to null", () => {
    const parsed = correctionInputSchema.safeParse({ note: "fixed a date" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.by).toBeNull();
  });
});
