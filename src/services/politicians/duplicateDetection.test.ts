import { describe, expect, it } from "vitest";

import {
  findLikelyDuplicates,
  normalize,
  osaDistance,
  similarity,
  type DuplicateCandidate,
} from "./duplicateDetection";
import type { PoliticianRecord } from "./politicianTypes";

function rec(overrides: Partial<PoliticianRecord>): PoliticianRecord {
  return {
    slug: "x",
    version: 1,
    fullName: "Amara Okonkwo",
    pronoun: "she_her",
    office: "Senator, Anambra Central",
    level: "federal",
    constituency: "Anambra Central",
    state: "Anambra",
    partyAbbreviation: "LP",
    partyName: "Labour Party",
    status: "published",
    verifiedAt: "2026-12-01T00:00:00Z",
    sourceCount: 3,
    hasSourceProblem: false,
    missingFields: [],
    origin: "admin",
    ...overrides,
  };
}

describe("normalize / osaDistance / similarity", () => {
  it("normalizes case, diacritics, punctuation and whitespace", () => {
    expect(normalize("  Amára  O'Kónkwo!! ")).toBe("amara o konkwo");
  });

  it("osaDistance is 0 for equal, counts single edits, and treats a transposition as one edit", () => {
    expect(osaDistance("abc", "abc")).toBe(0);
    expect(osaDistance("abc", "abd")).toBe(1);
    expect(osaDistance("abc", "")).toBe(3);
    expect(osaDistance("okonkwo", "okonwko")).toBe(1); // adjacent transposition
  });

  it("similarity is 1 for equal (ignoring case/punctuation) and <1 for a typo", () => {
    expect(similarity("Amara Okonkwo", "amara okonkwo")).toBe(1);
    expect(similarity("Amara Okonkwo", "Amara Okonwko")).toBeGreaterThan(0.8);
    expect(similarity("Amara Okonkwo", "Bola Tinubu")).toBeLessThan(0.5);
  });
});

describe("findLikelyDuplicates", () => {
  const existing = [
    rec({ slug: "amara-okonkwo" }),
    rec({ slug: "bola-tinubu", fullName: "Bola Tinubu", office: "President", constituency: "Federal", state: "Federal" }),
  ];

  it("returns nothing when no existing record is close (happy path)", () => {
    const candidate: DuplicateCandidate = { fullName: "Ngozi Eze", office: "Chairperson, Nsukka LGA" };
    expect(findLikelyDuplicates(candidate, existing)).toEqual([]);
  });

  it("flags an exact (name, office, constituency) match as 'exact'", () => {
    const candidate: DuplicateCandidate = {
      fullName: "Amara Okonkwo",
      office: "Senator, Anambra Central",
      constituency: "Anambra Central",
    };
    const [top] = findLikelyDuplicates(candidate, existing);
    expect(top.confidence).toBe("exact");
    expect(top.record.slug).toBe("amara-okonkwo");
  });

  it("flags the same name under a different office as 'strong'", () => {
    const candidate: DuplicateCandidate = { fullName: "Amara Okonkwo", office: "Governor, Anambra" };
    const [top] = findLikelyDuplicates(candidate, existing);
    expect(top.confidence).toBe("strong");
  });

  it("flags a typo-level name with a matching office as 'strong'", () => {
    const candidate: DuplicateCandidate = {
      fullName: "Amara Okonwko", // transposed letters
      office: "Senator, Anambra Central",
    };
    const [top] = findLikelyDuplicates(candidate, existing);
    expect(top.confidence).toBe("strong");
  });

  it("flags a similar name alone as 'possible'", () => {
    const candidate: DuplicateCandidate = { fullName: "Amara Okonkwa", office: "Minister of Works" };
    const [top] = findLikelyDuplicates(candidate, existing);
    expect(top.confidence).toBe("possible");
  });

  it("ranks exact and strong ahead of possible", () => {
    const many = [
      rec({ slug: "possible-one", fullName: "Amara Okonkwa", office: "Minister" }),
      rec({ slug: "exact-one" }),
    ];
    const candidate: DuplicateCandidate = {
      fullName: "Amara Okonkwo",
      office: "Senator, Anambra Central",
      constituency: "Anambra Central",
    };
    const ranked = findLikelyDuplicates(candidate, many);
    expect(ranked[0].confidence).toBe("exact");
    expect(ranked[ranked.length - 1].confidence).toBe("possible");
  });

  it("does not mutate the input list", () => {
    const snapshot = JSON.stringify(existing);
    findLikelyDuplicates({ fullName: "Amara Okonkwo", office: "x" }, existing);
    expect(JSON.stringify(existing)).toBe(snapshot);
  });
});
