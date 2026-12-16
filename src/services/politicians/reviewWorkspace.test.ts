import { describe, it, expect } from "vitest";
import {
  REVIEW_CHECKLIST,
  EMPTY_CHECKLIST,
  deriveChecklistSignals,
  canVerify,
  statusForDecision,
  submitReview,
  reviewQueue,
  type ChecklistState,
  type ReviewInput,
} from "./reviewWorkspace";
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
  status: "awaiting_review",
  verified: false,
  lastCheckedAt: "2026-11-01",
  sourceCount: 3,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
};

const record = (over: Partial<PoliticianRecord> = {}): PoliticianRecord => ({ ...RECORD, ...over });
const ALL_PASS: ChecklistState = {
  sourceAttachedDated: true,
  matchesSource: true,
  factOpinionMarked: true,
  noUnresolvedConflict: true,
  pronounCorrect: true,
};
const input = (over: Partial<ReviewInput> = {}): ReviewInput => ({
  slug: "amara-okonkwo",
  reviewerId: "rev-1",
  reviewerName: "Ngozi (reviewer)",
  decision: "approved",
  checklist: ALL_PASS,
  note: "",
  ...over,
});

describe("checklist", () => {
  it("has the five §4.12 items and an all-false empty state", () => {
    expect(REVIEW_CHECKLIST).toHaveLength(5);
    expect(Object.values(EMPTY_CHECKLIST).every((v) => v === false)).toBe(true);
  });
});

describe("deriveChecklistSignals", () => {
  it("marks source + conflict items ok when a dated source exists and there is no conflict", () => {
    const signals = deriveChecklistSignals(record());
    const source = signals.find((s) => s.key === "sourceAttachedDated")!;
    const conflict = signals.find((s) => s.key === "noUnresolvedConflict")!;
    expect(source.signal).toBe("ok");
    expect(conflict.signal).toBe("ok");
    expect(signals.some((s) => s.blocked)).toBe(false);
  });
  it("blocks the source item when there is no dated source", () => {
    expect(deriveChecklistSignals(record({ sourceCount: 0 })).find((s) => s.key === "sourceAttachedDated")!.blocked).toBe(true);
    expect(deriveChecklistSignals(record({ lastCheckedAt: undefined })).find((s) => s.key === "sourceAttachedDated")!.blocked).toBe(true);
  });
  it("blocks the conflict item when a source conflict is unresolved (never auto-resolved)", () => {
    const conflict = deriveChecklistSignals(record({ hasSourceProblem: true })).find((s) => s.key === "noUnresolvedConflict")!;
    expect(conflict.blocked).toBe(true);
    expect(conflict.signal).toBe("warn");
  });
  it("leaves the three human-judgment items manual and never blocked", () => {
    for (const key of ["matchesSource", "factOpinionMarked", "pronounCorrect"] as const) {
      const s = deriveChecklistSignals(record()).find((x) => x.key === key)!;
      expect(s.signal).toBe("manual");
      expect(s.blocked).toBe(false);
    }
  });
});

describe("canVerify", () => {
  it("is true only when every item is affirmed and nothing is blocked", () => {
    expect(canVerify(record(), ALL_PASS)).toBe(true);
    expect(canVerify(record(), { ...ALL_PASS, matchesSource: false })).toBe(false);
  });
  it("is false when a conflict is unresolved, even if the reviewer ticked everything", () => {
    expect(canVerify(record({ hasSourceProblem: true }), ALL_PASS)).toBe(false);
  });
  it("is false when there is no dated source, even if everything is ticked", () => {
    expect(canVerify(record({ sourceCount: 0 }), ALL_PASS)).toBe(false);
  });
});

describe("statusForDecision — verify is not publish", () => {
  it("maps approved→verified, never published", () => {
    // The return type excludes "published" by construction, so verifying can never publish.
    const result: "verified" | "needs_correction" | "rejected" = statusForDecision("approved");
    expect(result).toBe("verified");
  });
  it("maps the return branches", () => {
    expect(statusForDecision("needs_correction")).toBe("needs_correction");
    expect(statusForDecision("rejected")).toBe("rejected");
  });
});

describe("submitReview", () => {
  it("verifies a clean record and captures the reviewer identity, moving it to verified (not published)", async () => {
    const r = await submitReview(record(), input());
    expect(r.status).toBe("write-path-pending");
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.review.resultingStatus).toBe("verified");
    expect(r.review.reviewerId).toBe("rev-1");
    expect(r.review.reviewerName).toBe("Ngozi (reviewer)");
    expect(JSON.stringify(r.review)).not.toMatch(/published/i);
  });

  it("refuses to verify when the checklist is incomplete (server-side gate)", async () => {
    const r = await submitReview(record(), input({ checklist: { ...ALL_PASS, pronounCorrect: false } }));
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") throw new Error("expected invalid");
    expect(r.errors.checklist).toBeDefined();
  });

  it("refuses to verify when a conflict is unresolved, even with every box ticked", async () => {
    const r = await submitReview(record({ hasSourceProblem: true }), input());
    expect(r.status).toBe("invalid");
  });

  it("requires a reason to return or reject", async () => {
    const ret = await submitReview(record(), input({ decision: "needs_correction", note: "" }));
    expect(ret.status).toBe("invalid");
    const rej = await submitReview(record(), input({ decision: "rejected", note: "   " }));
    expect(rej.status).toBe("invalid");
  });

  it("returns a record with a reason without needing the checklist to pass", async () => {
    const r = await submitReview(record(), input({ decision: "needs_correction", checklist: EMPTY_CHECKLIST, note: "Source link is dead." }));
    expect(r.status).toBe("write-path-pending");
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.review.resultingStatus).toBe("needs_correction");
  });

  it("refuses to review a record that is not awaiting review", async () => {
    const r = await submitReview(record({ status: "published" }), input());
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") throw new Error("expected invalid");
    expect(r.errors.status).toBeDefined();
  });

  it("requires a signed-in reviewer", async () => {
    const r = await submitReview(record(), input({ reviewerId: "", reviewerName: "" }));
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") throw new Error("expected invalid");
    expect(r.errors.reviewer).toBeDefined();
  });
});

describe("reviewQueue", () => {
  it("returns only records awaiting review", () => {
    const records = [record(), record({ slug: "b", status: "published" }), record({ slug: "c", status: "draft" })];
    expect(reviewQueue(records).map((r) => r.slug)).toEqual(["amara-okonkwo"]);
  });
});
