import { describe, it, expect } from "vitest";
import {
  AI_POPULATABLE_FIELDS,
  AI_EXCLUDED_FIELDS,
  isAiPopulatableField,
  isAiPopulated,
  aiPopulatedFieldList,
  applyAiPopulation,
  requestAiPopulation,
  type AiFieldProposal,
  type AiPopulatedMap,
} from "./aiPopulate";
import type { PoliticianRecord } from "./politicianTypes";

const RECORD: PoliticianRecord = {
  slug: "amara-okonkwo",
  version: 1,
  fullName: "Amara Okonkwo",
  pronoun: "she_her",
  office: "Senator, Anambra Central",
  level: "federal",
  constituency: "Anambra Central",
  state: "Anambra",
  partyAbbreviation: "APC",
  partyName: "All Progressives Congress",
  status: "draft",
  verified: false,
  sourceCount: 0,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
};

const proposal = (over: Partial<AiFieldProposal> & Pick<AiFieldProposal, "field">): AiFieldProposal => ({
  value: "A short, sourced bio.",
  sourceId: "src-1",
  sourceLabel: "Assembly record",
  ...over,
});

describe("allowlist", () => {
  it("never includes identity or pronoun", () => {
    expect(AI_POPULATABLE_FIELDS).not.toContain("fullName");
    expect(AI_POPULATABLE_FIELDS).not.toContain("pronoun");
    expect(Object.keys(AI_EXCLUDED_FIELDS)).toEqual(expect.arrayContaining(["fullName", "pronoun"]));
  });
  it("isAiPopulatableField guards loosely-typed input", () => {
    expect(isAiPopulatableField("shortBio")).toBe(true);
    expect(isAiPopulatableField("pronoun")).toBe(false);
    expect(isAiPopulatableField("status")).toBe(false);
  });
});

describe("provenance map helpers", () => {
  const map: AiPopulatedMap = { shortBio: { sourceId: "s1", sourceLabel: "Bio source" } };
  it("isAiPopulated reflects the map", () => {
    expect(isAiPopulated(map, "shortBio")).toBe(true);
    expect(isAiPopulated(map, "office")).toBe(false);
  });
  it("aiPopulatedFieldList returns populated fields in allowlist order", () => {
    const m: AiPopulatedMap = { shortBio: { sourceId: "s", sourceLabel: "x" }, office: { sourceId: "s", sourceLabel: "y" } };
    expect(aiPopulatedFieldList(m)).toEqual(["office", "shortBio"]);
  });
});

describe("applyAiPopulation", () => {
  it("applies a selected, sourced, non-empty proposal and records provenance", () => {
    const r = applyAiPopulation([proposal({ field: "shortBio" })], ["shortBio"]);
    expect(r.values).toEqual({ shortBio: "A short, sourced bio." });
    expect(r.aiPopulated.shortBio).toEqual({ sourceId: "src-1", sourceLabel: "Assembly record" });
    expect(r.skipped).toEqual([]);
  });

  it("skips a proposal with no source — an AI-populated field must cite its source", () => {
    const r = applyAiPopulation([proposal({ field: "shortBio", sourceId: "", sourceLabel: "" })], ["shortBio"]);
    expect(r.values).toEqual({});
    expect(r.aiPopulated).toEqual({});
    expect(r.skipped[0].reason).toMatch(/source/i);
  });

  it("skips an empty-value proposal — a blank is never stored", () => {
    const r = applyAiPopulation([proposal({ field: "shortBio", value: "   " })], ["shortBio"]);
    expect(r.values).toEqual({});
    expect(r.skipped[0].reason).toMatch(/blank|no value/i);
  });

  it("skips a field that was not selected", () => {
    const r = applyAiPopulation([proposal({ field: "office" })], ["shortBio"]);
    expect(r.values).toEqual({});
    expect(r.skipped[0].reason).toMatch(/not selected/i);
  });

  it("skips a field that is not AI-populatable (identity/pronoun can never be set)", () => {
    const r = applyAiPopulation([{ field: "pronoun" as never, value: "she_her", sourceId: "s", sourceLabel: "x" }], ["shortBio"]);
    expect(r.values).toEqual({});
    expect(r.skipped[0].reason).toMatch(/not a field ai may populate/i);
  });

  it("never emits a status or published flag (result keeps the record a draft)", () => {
    const r = applyAiPopulation([proposal({ field: "shortBio" })], ["shortBio"]);
    expect(r).not.toHaveProperty("status");
    expect(JSON.stringify(r)).not.toMatch(/published|publish/i);
  });
});

describe("requestAiPopulation", () => {
  it("returns none-selected when nothing is chosen", async () => {
    expect(await requestAiPopulation(RECORD, [])).toEqual({ status: "none-selected" });
  });

  it("returns write-path-pending for allowlisted fields, calling no model and saving nothing", async () => {
    const r = await requestAiPopulation(RECORD, ["shortBio", "office"]);
    expect(r).toEqual({ status: "write-path-pending", fields: ["shortBio", "office"] });
  });

  it("returns error if a non-allowlisted field is requested (defensive)", async () => {
    const r = await requestAiPopulation(RECORD, ["pronoun" as never]);
    expect(r.status).toBe("error");
  });
});
