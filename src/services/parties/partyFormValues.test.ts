import { describe, it, expect } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "./admin-parties.fixtures";
import { partyFormSchema } from "./partyFormSchema";
import { emptyPartyFormValues, partyToFormValues } from "./partyFormValues";

describe("partyToFormValues", () => {
  it("produces schema-valid values for every fixture party (round-trips the draft)", () => {
    for (const party of ADMIN_PARTY_FIXTURES) {
      const parsed = partyFormSchema.safeParse(partyToFormValues(party));
      expect(parsed.success, `${party.slug}: ${parsed.success ? "" : JSON.stringify(parsed.error.issues)}`).toBe(true);
    }
  });

  it("preserves explicit null (missing) values rather than blanking them", () => {
    const sdp = partyToFormValues(ADMIN_PARTY_FIXTURES.find((p) => p.slug === "sdp")!);
    expect(sdp.membershipFigures).toBeNull();
    expect(sdp.federalSeats).toBeNull();
    expect(sdp.ballotSymbol).toBeNull();
  });
});

describe("emptyPartyFormValues", () => {
  it("has the full form shape with safe enum defaults", () => {
    const values = emptyPartyFormValues();
    expect(values.registrationStatus).toBe("registered");
    expect(values.levelOfOperation).toBe("national");
    expect(values.resultsImportStatus).toBe("awaiting-import");
    expect(values.officers).toEqual([]);
    expect(values.sources).toEqual([]);
  });

  it("is incomplete until the required identity fields are filled", () => {
    // The empty defaults are the form's starting point, not a valid party (required names are blank).
    expect(partyFormSchema.safeParse(emptyPartyFormValues()).success).toBe(false);
  });
});
