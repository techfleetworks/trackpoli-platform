import { describe, expect, it } from "vitest";

import { createPoliticianDraft, validateCreateInput, type CreatePoliticianInput } from "./createPolitician";

// A valid, non-duplicate candidate. "Tobias Mensah" matches none of the fixtures, so it passes the duplicate
// guard; individual tests perturb one field to isolate each rule.
const VALID: CreatePoliticianInput = {
  fullName: "Tobias Mensah",
  office: "Commissioner for Works, Kano",
  level: "state",
  constituency: "Kano",
  state: "Kano",
  pronoun: "they_them",
  primarySourceUrl: "https://example.org/profile",
};

function make(overrides: Partial<CreatePoliticianInput>): CreatePoliticianInput {
  return { ...VALID, ...overrides };
}

describe("validateCreateInput", () => {
  it("accepts a complete, valid input (happy path)", () => {
    expect(validateCreateInput(VALID)).toEqual({});
  });

  it("requires full name, office, constituency and state", () => {
    const errors = validateCreateInput(
      make({ fullName: "  ", office: "", constituency: " ", state: "" }),
    );
    expect(Object.keys(errors).sort()).toEqual(["constituency", "fullName", "office", "state"]);
  });

  it("requires the LGA only for lga-level records", () => {
    expect(validateCreateInput(make({ level: "lga", lga: "" })).lga).toBeTruthy();
    expect(validateCreateInput(make({ level: "lga", lga: "Nsukka" })).lga).toBeUndefined();
    expect(validateCreateInput(make({ level: "state", lga: "" })).lga).toBeUndefined();
  });

  it("requires a primary source and rejects a non-http(s) URL", () => {
    expect(validateCreateInput(make({ primarySourceUrl: "" })).primarySourceUrl).toMatch(/primary source/i);
    expect(validateCreateInput(make({ primarySourceUrl: "ftp://x" })).primarySourceUrl).toMatch(/http/i);
    expect(validateCreateInput(make({ primarySourceUrl: "not a url" })).primarySourceUrl).toBeTruthy();
    expect(validateCreateInput(make({ primarySourceUrl: "https://ok.test/a" })).primarySourceUrl).toBeUndefined();
  });
});

describe("createPoliticianDraft", () => {
  it("returns 'invalid' with field errors when the input is incomplete", async () => {
    const result = await createPoliticianDraft(make({ fullName: "" }));
    expect(result.status).toBe("invalid");
    if (result.status === "invalid") expect(result.errors.fullName).toBeTruthy();
  });

  it("flags a duplicate of an existing fixture and does not proceed", async () => {
    const result = await createPoliticianDraft(
      make({
        fullName: "Amara Okonkwo",
        office: "Senator, Anambra Central",
        constituency: "Anambra Central",
        state: "Anambra",
      }),
    );
    expect(result.status).toBe("duplicate");
    if (result.status === "duplicate") expect(result.matches[0].confidence).toBe("exact");
  });

  it("proceeds past a duplicate when force is set (the editor chose 'Create anyway')", async () => {
    const result = await createPoliticianDraft(
      make({ fullName: "Amara Okonkwo", office: "Senator, Anambra Central", constituency: "Anambra Central" }),
      { force: true },
    );
    expect(result.status).toBe("write-path-pending");
  });

  it("returns 'write-path-pending' (validated, de-duplicated, not yet persisted) for a clean new record", async () => {
    const result = await createPoliticianDraft(VALID);
    expect(result.status).toBe("write-path-pending");
    if (result.status === "write-path-pending") expect(result.input.fullName).toBe("Tobias Mensah");
  });

  it("validates before de-duplicating: an invalid duplicate reports 'invalid', not 'duplicate'", async () => {
    const result = await createPoliticianDraft(
      make({ fullName: "Amara Okonkwo", primarySourceUrl: "" }),
    );
    expect(result.status).toBe("invalid");
  });
});
