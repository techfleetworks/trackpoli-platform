import { describe, expect, it } from "vitest";
import { decideMfaGate, type MfaGateInput, normalisePath } from "./requireMfa";

function input(over: Partial<MfaGateInput> = {}): MfaGateInput {
  return {
    path: "/settings/security",
    authenticated: true,
    currentLevel: "aal2",
    nextLevel: "aal2",
    ...over,
  };
}

describe("normalisePath", () => {
  it("strips the /admin basePath", () => {
    expect(normalisePath("/admin/settings/security")).toBe("/settings/security");
    expect(normalisePath("/admin")).toBe("/");
  });

  it("leaves an already-bare path untouched", () => {
    expect(normalisePath("/sign-in")).toBe("/sign-in");
  });
});

describe("decideMfaGate — unauthenticated", () => {
  it("allows a public path", () => {
    expect(decideMfaGate(input({ authenticated: false, path: "/sign-in", currentLevel: null, nextLevel: null }))).toEqual({
      action: "allow",
    });
  });

  it("sends a protected path to sign-in", () => {
    expect(
      decideMfaGate(input({ authenticated: false, path: "/settings/security", currentLevel: null, nextLevel: null })),
    ).toEqual({ action: "sign-in" });
  });

  it("treats the OAuth callback as public", () => {
    expect(
      decideMfaGate(input({ authenticated: false, path: "/auth/callback", currentLevel: null, nextLevel: null })),
    ).toEqual({ action: "allow" });
  });

  it("treats the session-expired screen as public (no session after a timeout)", () => {
    expect(
      decideMfaGate(input({ authenticated: false, path: "/session-expired", currentLevel: null, nextLevel: null })),
    ).toEqual({ action: "allow" });
  });

  it("treats the public consumer surface (/app) as reachable without a session (ADR-0036/0037)", () => {
    // An anonymous visitor to the public Party app must NOT be bounced to /admin/sign-in — the /app segment
    // is the public surface. Whether the screens are published is the PUBLIC_APP_ENABLED flag's job, not the
    // sign-in guard's. The admin's own /parties lives directly under the basePath (not /app/parties), so it
    // is unaffected by this allowance.
    for (const path of ["/app", "/app/parties", "/app/parties/apc"]) {
      expect(
        decideMfaGate(input({ authenticated: false, path, currentLevel: null, nextLevel: null })),
        `${path} must be reachable without a session`,
      ).toEqual({ action: "allow" });
    }
  });

  it("still guards the admin's own /parties (it is NOT under the public /app prefix)", () => {
    // Disconfirming case for the public-path widening: the admin segment must stay protected.
    expect(
      decideMfaGate(input({ authenticated: false, path: "/parties", currentLevel: null, nextLevel: null })),
    ).toEqual({ action: "sign-in" });
  });

  it("treats the account-deactivated screen as public (reachable with or without a session)", () => {
    // TP1-09 follow-up: a deactivated session is redirected to /deactivated and the screen destroys the
    // session on mount, so the two-factor funnel must not catch it — at aal1 it stays an "allow", not "enrol".
    expect(
      decideMfaGate(input({ authenticated: false, path: "/deactivated", currentLevel: null, nextLevel: null })),
    ).toEqual({ action: "allow" });
    expect(
      decideMfaGate(input({ path: "/deactivated", currentLevel: "aal1", nextLevel: "aal1" })),
    ).toEqual({ action: "allow" });
  });

  it("treats the password-recovery + email-link-landing routes as public (reachable signed out)", () => {
    for (const path of [
      "/forgot-password",
      "/forgot-password/sent", // covered by the /forgot-password prefix match
      "/reset-password",
      "/auth/confirm",
      "/api/auth/confirm", // the Continue token-exchange POST runs while signed out — it must be public too
      "/api/request-password-reset",
      "/api/reset-password",
    ]) {
      expect(
        decideMfaGate(input({ authenticated: false, path, currentLevel: null, nextLevel: null })),
        `${path} must be reachable without a session, not bounced to /sign-in`,
      ).toEqual({ action: "allow" });
    }
  });
});

describe("decideMfaGate — authenticated at aal2", () => {
  it("allows any protected path", () => {
    expect(decideMfaGate(input({ currentLevel: "aal2", nextLevel: "aal2" }))).toEqual({ action: "allow" });
  });
});

describe("decideMfaGate — authenticated below aal2", () => {
  it("routes a factorless session to enrol on a gated path", () => {
    expect(decideMfaGate(input({ currentLevel: "aal1", nextLevel: "aal1" }))).toEqual({ action: "enrol" });
  });

  it("routes a session with a verified factor to verify on a gated path", () => {
    expect(decideMfaGate(input({ currentLevel: "aal1", nextLevel: "aal2" }))).toEqual({ action: "verify" });
  });

  it("does NOT bounce a recovery session (aal1) away from /reset-password", () => {
    // A recovery link signs the user in at aal1; the reset screen must stay reachable so they can set a new
    // password, instead of being funnelled to two-factor enrolment (it is in MFA_PUBLIC_PATHS).
    expect(decideMfaGate(input({ path: "/reset-password", currentLevel: "aal1", nextLevel: "aal1" }))).toEqual({
      action: "allow",
    });
  });

  it("does NOT redirect on the enrol screen itself (no loop)", () => {
    expect(decideMfaGate(input({ path: "/mfa/enrol", currentLevel: "aal1", nextLevel: "aal1" }))).toEqual({
      action: "allow",
    });
  });

  it("does NOT redirect on the verify screen itself (no loop)", () => {
    expect(decideMfaGate(input({ path: "/sign-in/verify", currentLevel: "aal1", nextLevel: "aal2" }))).toEqual({
      action: "allow",
    });
  });

  it("does NOT redirect the enrol/verify API routes", () => {
    expect(decideMfaGate(input({ path: "/api/mfa/verify", currentLevel: "aal1", nextLevel: "aal2" }))).toEqual({
      action: "allow",
    });
    expect(decideMfaGate(input({ path: "/api/mfa/enrol", currentLevel: "aal1", nextLevel: "aal1" }))).toEqual({
      action: "allow",
    });
  });

  it("does NOT redirect the activity ping (the idle timer keeps running during forced enrolment)", () => {
    expect(decideMfaGate(input({ path: "/api/session/activity", currentLevel: "aal1", nextLevel: "aal1" }))).toEqual({
      action: "allow",
    });
  });

  it("leaves a sub-aal2 session on a public path alone", () => {
    expect(decideMfaGate(input({ path: "/sign-in", currentLevel: "aal1", nextLevel: "aal1" }))).toEqual({
      action: "allow",
    });
  });

  it("skips MFA routing when the assurance level could not be read (RLS still protects data)", () => {
    expect(decideMfaGate(input({ currentLevel: null, nextLevel: null }))).toEqual({ action: "allow" });
  });
});
