import { describe, it, expect } from "vitest";
import {
  planBulkOperation,
  commitBulkOperation,
  partyChangeTimelineEvent,
  summarizeRun,
  retryableItems,
  runFullySucceeded,
  type ChangePartyParams,
  type BulkRunItem,
} from "./bulkOperations";
import type { PoliticianRecord } from "./politicianTypes";

const make = (over: Partial<PoliticianRecord> = {}): PoliticianRecord => ({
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
  sourceCount: 2,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
  ...over,
});

const PARTY: ChangePartyParams = {
  partyId: "apga",
  partyAbbreviation: "APGA",
  partyName: "All Progressives Grand Alliance",
  sourceUrl: "https://inec.gov.ng/change",
  effectiveDate: "2026-10-01",
};

describe("planBulkOperation — send to review", () => {
  it("is eligible for a draft or returned record, skipped otherwise with a reason", () => {
    const plan = planBulkOperation(
      [make({ slug: "a", status: "draft" }), make({ slug: "b", status: "needs_correction" }), make({ slug: "c", status: "published" }), make({ slug: "d", status: "awaiting_review" })],
      "sendToReview",
    );
    expect(plan.eligibleCount).toBe(2);
    expect(plan.items.find((i) => i.slug === "c")!.eligible).toBe(false);
    expect(plan.items.find((i) => i.slug === "c")!.reason).toMatch(/published/i);
    expect(plan.items.find((i) => i.slug === "d")!.reason).toMatch(/already awaiting/i);
  });
});

describe("planBulkOperation — change party", () => {
  it("is eligible when the party differs, skipped when it is already that party", () => {
    const plan = planBulkOperation([make({ slug: "a", partyAbbreviation: "APC" }), make({ slug: "b", partyAbbreviation: "APGA" })], "changeParty", PARTY);
    expect(plan.items.find((i) => i.slug === "a")!.eligible).toBe(true);
    expect(plan.items.find((i) => i.slug === "b")!.eligible).toBe(false);
    expect(plan.items.find((i) => i.slug === "b")!.reason).toMatch(/already in APGA/i);
  });

  it("is a fatal error without a target party, a valid source, or a date (§6a sourced + dated)", () => {
    expect(planBulkOperation([make()], "changeParty", { ...PARTY, partyId: "" }).fatalError).toMatch(/target party/i);
    expect(planBulkOperation([make()], "changeParty", { ...PARTY, sourceUrl: "not-a-url" }).fatalError).toMatch(/source/i);
    expect(planBulkOperation([make()], "changeParty", { ...PARTY, sourceUrl: "javascript:alert(1)" }).fatalError).toMatch(/source/i);
    expect(planBulkOperation([make()], "changeParty", { ...PARTY, effectiveDate: "" }).fatalError).toMatch(/date/i);
  });
});

describe("planBulkOperation — delete", () => {
  it("is eligible for a non-published record, skipped for a published one", () => {
    const plan = planBulkOperation([make({ slug: "a", status: "draft" }), make({ slug: "b", status: "published" })], "delete");
    expect(plan.items.find((i) => i.slug === "a")!.eligible).toBe(true);
    const published = plan.items.find((i) => i.slug === "b")!;
    expect(published.eligible).toBe(false);
    expect(published.reason).toMatch(/unpublish/i);
  });

  it("is a fatal error with an empty selection", () => {
    expect(planBulkOperation([], "delete").fatalError).toMatch(/no records/i);
  });
});

describe("partyChangeTimelineEvent (§6a coupling)", () => {
  it("is dated, sourced, worth-checking and typed party_change", () => {
    const ev = partyChangeTimelineEvent(PARTY);
    expect(ev).toMatchObject({ type: "party_change", date: "2026-10-01", sourceUrl: "https://inec.gov.ng/change", worthChecking: true });
    expect(ev.summary).toMatch(/APGA/);
  });
});

describe("commitBulkOperation", () => {
  it("returns write-path-pending with eligible pending + skipped items, saving nothing", async () => {
    const plan = planBulkOperation([make({ slug: "a", status: "draft" }), make({ slug: "b", status: "published" })], "sendToReview");
    const r = await commitBulkOperation(plan);
    expect(r.status).toBe("write-path-pending");
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.counts).toEqual({ pending: 1, skipped: 1 });
    expect(r.items.find((i) => i.slug === "a")!.outcome).toBe("pending");
    expect(r.items.find((i) => i.slug === "b")!.outcome).toBe("skipped");
  });

  it("couples the party_change timeline event on a party change — guaranteed from the plan, no second arg", async () => {
    const plan = planBulkOperation([make({ partyAbbreviation: "APC" })], "changeParty", PARTY);
    expect(plan.params).toEqual(PARTY); // the validated params ride on the plan
    const r = await commitBulkOperation(plan);
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.timelineEvent?.type).toBe("party_change");
    expect(r.timelineEvent?.worthChecking).toBe(true);
  });

  it("refuses a change-party plan that somehow lost its params (coupling guaranteed at the seam)", async () => {
    const plan = planBulkOperation([make({ partyAbbreviation: "APC" })], "changeParty", PARTY);
    const stripped = { ...plan, params: undefined };
    const r = await commitBulkOperation(stripped);
    expect(r.status).toBe("error");
  });

  it("is an error on a fatal plan and nothing-eligible when all are skipped", async () => {
    const fatal = await commitBulkOperation(planBulkOperation([], "delete"));
    expect(fatal.status).toBe("error");
    const none = await commitBulkOperation(planBulkOperation([make({ status: "published" })], "delete"));
    expect(none.status).toBe("nothing-eligible");
  });
});

describe("partial-failure handling (6.5)", () => {
  const run: BulkRunItem[] = [
    { slug: "a", fullName: "A", outcome: "succeeded" },
    { slug: "b", fullName: "B", outcome: "failed", reason: "write timeout" },
    { slug: "c", fullName: "C", outcome: "skipped", reason: "published" },
  ];

  it("summarizes a mixed run", () => {
    expect(summarizeRun(run)).toEqual({ succeeded: 1, failed: 1, skipped: 1, total: 3 });
  });

  it("offers only the FAILED records for retry (a skipped record is not a transient failure)", () => {
    expect(retryableItems(run).map((i) => i.slug)).toEqual(["b"]);
  });

  it("reports full success only when nothing failed", () => {
    expect(runFullySucceeded(run)).toBe(false);
    expect(runFullySucceeded([{ slug: "a", fullName: "A", outcome: "succeeded" }, { slug: "c", fullName: "C", outcome: "skipped" }])).toBe(true);
  });
});
