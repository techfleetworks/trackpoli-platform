import { describe, expect, it } from "vitest";
import { resolvePublicAppEnabled } from "./publicApp";

// The launch gate for the public consumer surface (ADR-0037). The disconfirming cases come first: the gate
// must fail CLOSED, so anything that is not the exact string "true" keeps the surface hidden. Proving that is
// what makes the pre-launch state safe (owasp-secure-coding-bdd) and the switch reversible (release-safety).
describe("resolvePublicAppEnabled", () => {
  it("is OFF when the flag is unset (deploy is not release — hidden by default)", () => {
    expect(resolvePublicAppEnabled({})).toBe(false);
  });

  it("fails CLOSED on any value that is not exactly \"true\" (a misconfiguration stays hidden)", () => {
    for (const raw of ["false", "1", "0", "TRUE", "True", "yes", "on", "enabled", " true ", "true ", ""]) {
      expect(
        resolvePublicAppEnabled({ PUBLIC_APP_ENABLED: raw }),
        `PUBLIC_APP_ENABLED=${JSON.stringify(raw)} must NOT release the surface`,
      ).toBe(false);
    }
  });

  it("is ON only for the exact string \"true\" (the deliberate go-live value)", () => {
    expect(resolvePublicAppEnabled({ PUBLIC_APP_ENABLED: "true" })).toBe(true);
  });
});
