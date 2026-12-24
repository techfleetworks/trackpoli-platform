import { describe, expect, it } from "vitest";

import { getPublishedPolitician, listPublishedPoliticians } from "./publicProfile";
import { PUBLIC_POLITICIAN_FIXTURES } from "./publicProfile.fixtures";
import { POLITICIAN_FIXTURES } from "./politicians.fixtures";

// Unit coverage for the public politician read model (ADR-0065). The sharpest test is the disconfirming
// one: a non-published admin record (draft, awaiting_review, verified-but-held, needs_correction,
// rejected) must be UNREACHABLE through the public reader, proving the published-only boundary lives at
// the read seam and not in a forgettable UI filter.

describe("listPublishedPoliticians", () => {
  it("returns the whole published projection with no query", () => {
    expect(listPublishedPoliticians()).toHaveLength(PUBLIC_POLITICIAN_FIXTURES.length);
  });

  it("returns a new array (callers cannot mutate the projection)", () => {
    const a = listPublishedPoliticians();
    const b = listPublishedPoliticians();
    expect(a).not.toBe(b);
    expect(a).not.toBe(PUBLIC_POLITICIAN_FIXTURES);
  });

  it("matches on name, office and constituency, case-insensitively", () => {
    expect(listPublishedPoliticians({ search: "AMARA" }).map((p) => p.slug)).toEqual([
      "amara-okonkwo",
    ]);
    expect(listPublishedPoliticians({ search: "governor" }).map((p) => p.slug)).toEqual([
      "bello-danjuma",
    ]);
    expect(listPublishedPoliticians({ search: "anambra" }).map((p) => p.slug)).toEqual([
      "amara-okonkwo",
    ]);
  });

  it("treats an empty/whitespace search as matching everything", () => {
    expect(listPublishedPoliticians({ search: "   " })).toHaveLength(
      PUBLIC_POLITICIAN_FIXTURES.length,
    );
  });

  it("returns an empty array when nothing matches", () => {
    expect(listPublishedPoliticians({ search: "no-such-person" })).toEqual([]);
  });

  it("contains only published records — no non-published admin person leaks in", () => {
    const publishedSlugs = new Set(listPublishedPoliticians().map((p) => p.slug));
    const nonPublishedAdminSlugs = POLITICIAN_FIXTURES.filter(
      (r) => r.status !== "published",
    ).map((r) => r.slug);
    for (const slug of nonPublishedAdminSlugs) {
      expect(publishedSlugs.has(slug)).toBe(false);
    }
  });
});

describe("getPublishedPolitician", () => {
  it("resolves a published politician by slug", () => {
    const amara = getPublishedPolitician("amara-okonkwo");
    expect(amara?.fullName).toBe("Amara Okonkwo");
    expect(amara?.promises.length).toBeGreaterThan(0);
    expect(amara?.timeline.length).toBeGreaterThan(0);
  });

  it("returns undefined for an unknown slug", () => {
    expect(getPublishedPolitician("nobody")).toBeUndefined();
  });

  it("returns undefined for a verified-but-held admin record (not published, not public)", () => {
    // taiwo-adeyemi is `verified` in the admin fixtures but never published — unreachable publicly.
    const held = POLITICIAN_FIXTURES.find((r) => r.slug === "taiwo-adeyemi");
    expect(held?.status).toBe("verified");
    expect(getPublishedPolitician("taiwo-adeyemi")).toBeUndefined();
  });

  it("returns undefined for a draft admin record", () => {
    const draft = POLITICIAN_FIXTURES.find((r) => r.status === "draft");
    expect(draft).toBeDefined();
    expect(getPublishedPolitician(draft!.slug)).toBeUndefined();
  });

  it("carries every published claim with a source citation", () => {
    for (const politician of listPublishedPoliticians()) {
      for (const promise of politician.promises) {
        expect(promise.source.url).toMatch(/^https?:\/\//);
        expect(promise.source.publisher.length).toBeGreaterThan(0);
      }
      for (const position of politician.positions) {
        expect(position.source.url).toMatch(/^https?:\/\//);
      }
    }
  });
});
