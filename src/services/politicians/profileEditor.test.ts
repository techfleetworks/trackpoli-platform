import { describe, it, expect } from "vitest";

import {
  validateProfileDraft,
  isPublishReady,
  saveProfileDraft,
  draftFromRecord,
  profileFieldOrder,
  type ProfileDraftInput,
} from "./profileEditor";
import type { PoliticianRecord } from "./politicianTypes";

function draft(overrides: Partial<ProfileDraftInput> = {}): ProfileDraftInput {
  return {
    pronoun: "they_them",
    level: "federal",
    values: {
      fullName: "Amara Okonkwo",
      office: "Senator, Anambra Central",
      constituency: "Anambra Central",
      state: "Anambra",
      lga: "",
      shortBio: "",
    },
    meta: {},
    ...overrides,
  };
}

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
  status: "published",
  verifiedAt: "2026-12-01T00:00:00Z",
  lastCheckedAt: "2026-11-01",
  publishedAt: "2026-11-02",
  sourceCount: 3,
  hasSourceProblem: false,
  missingFields: [],
  origin: "admin",
};

describe("validateProfileDraft", () => {
  it("passes a complete draft", () => {
    expect(validateProfileDraft(draft())).toEqual({});
  });

  it("flags each empty required identity field", () => {
    const errors = validateProfileDraft(
      draft({
        values: { fullName: "", office: "  ", constituency: "", state: "", lga: "", shortBio: "" },
      }),
    );
    expect(errors.fullName).toBe("required");
    expect(errors.office).toBe("required");
    expect(errors.constituency).toBe("required");
    expect(errors.state).toBe("required");
  });

  it("requires lga only at lga level", () => {
    const federal = validateProfileDraft(draft({ level: "federal" }));
    expect(federal.lga).toBeUndefined();
    const lga = validateProfileDraft(
      draft({
        level: "lga",
        values: {
          fullName: "A",
          office: "Chair",
          constituency: "Nsukka",
          state: "Enugu",
          lga: "",
          shortBio: "",
        },
      }),
    );
    expect(lga.lga).toBe("required");
  });

  it("never errors on an empty optional field (shortBio can be blank in a draft)", () => {
    expect(validateProfileDraft(draft({ values: { ...draft().values, shortBio: "" } })).shortBio).toBeUndefined();
  });
});

describe("isPublishReady (unavailable, not blank)", () => {
  it("a filled field is publish-ready", () => {
    expect(isPublishReady("shortBio", draft({ values: { ...draft().values, shortBio: "A bio." } }))).toBe(true);
  });

  it("a blank field marked unavailable is publish-ready", () => {
    expect(isPublishReady("shortBio", draft({ meta: { shortBio: { isUnavailable: true } } }))).toBe(true);
  });

  it("a blank field NOT marked unavailable is NOT publish-ready", () => {
    expect(isPublishReady("shortBio", draft())).toBe(false);
  });
});

describe("saveProfileDraft (write seam, no persistence)", () => {
  it("returns invalid with the field errors when required fields are missing", async () => {
    const out = await saveProfileDraft(draft({ values: { ...draft().values, office: "" } }), 4);
    expect(out.status).toBe("invalid");
    if (out.status === "invalid") expect(out.errors.office).toBe("required");
  });

  it("returns write-path-pending on a clean draft, carrying the version, and does NOT persist", async () => {
    const out = await saveProfileDraft(draft(), 4);
    expect(out.status).toBe("write-path-pending");
    if (out.status === "write-path-pending") {
      expect(out.input.values.fullName).toBe("Amara Okonkwo");
      expect(out.baseVersion).toBe(4);
      expect(out.nextVersion).toBe(5);
    }
  });

  it("returns version_conflict when the stored version moved on since the screen read it", async () => {
    const out = await saveProfileDraft(draft(), 4, 5);
    expect(out.status).toBe("version_conflict");
    if (out.status === "version_conflict") {
      expect(out.baseVersion).toBe(4);
      expect(out.latestVersion).toBe(5);
    }
  });

  it("validates before checking the version — an invalid draft never reports a conflict", async () => {
    const out = await saveProfileDraft(draft({ values: { ...draft().values, fullName: "" } }), 4, 5);
    expect(out.status).toBe("invalid");
  });
});

describe("profileFieldOrder (single owner of the per-level field set)", () => {
  it("omits lga for federal/state and includes it for lga, bio always last", () => {
    expect(profileFieldOrder("federal")).toEqual(["fullName", "office", "constituency", "state", "shortBio"]);
    expect(profileFieldOrder("state")).toEqual(["fullName", "office", "constituency", "state", "shortBio"]);
    expect(profileFieldOrder("lga")).toEqual([
      "fullName",
      "office",
      "constituency",
      "state",
      "lga",
      "shortBio",
    ]);
  });

  it("agrees with validateProfileDraft on when lga is required", () => {
    // lga present in the field order iff validation can flag it required at that level.
    const lgaErrors = validateProfileDraft(
      draft({
        level: "lga",
        values: { fullName: "A", office: "B", constituency: "C", state: "D", lga: "", shortBio: "" },
      }),
    );
    expect(profileFieldOrder("lga").includes("lga")).toBe(true);
    expect(lgaErrors.lga).toBe("required");
    expect(profileFieldOrder("federal").includes("lga")).toBe(false);
  });
});

describe("draftFromRecord", () => {
  it("seeds editable values from the record and bio empty, without mutating the record", () => {
    const frozen = Object.freeze({ ...RECORD });
    const d = draftFromRecord(frozen);
    expect(d.pronoun).toBe("she_her");
    expect(d.values.fullName).toBe("Amara Okonkwo");
    expect(d.values.shortBio).toBe("");
    expect(d.meta.fullName?.lastCheckedAt).toBe("2026-11-01");
  });

  it("seeds lga from an lga-level record", () => {
    const lgaRecord: PoliticianRecord = { ...RECORD, level: "lga", lga: "Nsukka" };
    expect(draftFromRecord(lgaRecord).values.lga).toBe("Nsukka");
  });
});
