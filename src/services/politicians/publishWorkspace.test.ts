import { describe, expect, it } from "vitest";

import type { PoliticianRecord } from "./politicianTypes";
import {
  canPublish,
  derivePublishChecklist,
  discardChanges,
  publishQueue,
  publishRecord,
  unpublishRecord,
} from "./publishWorkspace";

// The publish seam (ADR-0066 G3). Verify ≠ publish: publishing is its own gated human step. The disconfirming
// cases are the point — a record that must NOT publish (not verified, a block, an un-acknowledged warning, a
// stale version) must be refused, not waved through, and the result must never claim a record went public.

const base: PoliticianRecord = {
  slug: "amara-okonkwo",
  version: 4,
  fullName: "Amara Okonkwo",
  pronoun: "she_her",
  office: "Senator, Anambra Central",
  level: "federal",
  constituency: "Anambra Central",
  state: "Anambra",
  partyAbbreviation: "APC",
  partyName: "All Progressives Congress",
  status: "verified",
  verifiedAt: "2026-12-01T00:00:00Z",
  lastCheckedAt: "2026-12-01",
  sourceCount: 2,
  hasSourceProblem: false,
  missingFields: [],
  origin: "admin",
};

const publisher = { id: "u-1", name: "Ada Reviewer" };
const clean = (over: Partial<PoliticianRecord> = {}): PoliticianRecord => ({ ...base, ...over });

describe("derivePublishChecklist", () => {
  it("has no blocks or warnings for a clean, admin-origin verified record", () => {
    expect(derivePublishChecklist(clean())).toEqual({ blocks: [], warnings: [] });
  });

  it("blocks on missing required fields", () => {
    expect(derivePublishChecklist(clean({ missingFields: ["office"] })).blocks).toContain("required_fields_missing");
  });

  it("blocks when there is no dated source (no sources, or no last-checked date)", () => {
    expect(derivePublishChecklist(clean({ sourceCount: 0 })).blocks).toContain("no_dated_source");
    expect(derivePublishChecklist(clean({ lastCheckedAt: undefined })).blocks).toContain("no_dated_source");
  });

  it("blocks on an unresolved source problem", () => {
    expect(derivePublishChecklist(clean({ hasSourceProblem: true })).blocks).toContain("unresolved_source_problem");
  });

  it("warns (does not block) when the record was AI-populated", () => {
    const checklist = derivePublishChecklist(clean({ origin: "ai" }));
    expect(checklist.warnings).toContain("ai_populated");
    expect(checklist.blocks).toEqual([]);
  });
});

describe("canPublish", () => {
  it("is true for a clean verified record", () => {
    expect(canPublish(clean())).toBe(true);
  });
  it("is false for a non-verified record even when the checklist is clean", () => {
    expect(canPublish(clean({ status: "draft" }))).toBe(false);
    expect(canPublish(clean({ status: "published" }))).toBe(false);
  });
  it("is false for a verified record with a block", () => {
    expect(canPublish(clean({ missingFields: ["office"] }))).toBe(false);
  });
});

describe("publishRecord", () => {
  it("publishes a clean verified record (deferred write), moving it to published and bumping the version", async () => {
    const r = await publishRecord(clean(), { slug: base.slug, publisher, acknowledgedWarnings: [] });
    expect(r.status).toBe("write-path-pending");
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.transition.resultingStatus).toBe("published");
    expect(r.transition.nextVersion).toBe(5);
    expect(r.transition.publisherName).toBe("Ada Reviewer");
  });

  it("refuses to publish a record that is not verified (invalid_transition)", async () => {
    const r = await publishRecord(clean({ status: "draft" }), { slug: base.slug, publisher, acknowledgedWarnings: [] });
    expect(r).toEqual({ status: "error", code: "invalid_transition" });
  });

  it("refuses to publish past a block (publish_blocked)", async () => {
    const r = await publishRecord(clean({ hasSourceProblem: true }), {
      slug: base.slug,
      publisher,
      acknowledgedWarnings: [],
    });
    expect(r).toEqual({ status: "error", code: "publish_blocked" });
  });

  it("refuses to publish an AI-populated record until the warning is acknowledged", async () => {
    const r = await publishRecord(clean({ origin: "ai" }), { slug: base.slug, publisher, acknowledgedWarnings: [] });
    expect(r).toEqual({ status: "error", code: "warning_not_acknowledged" });
  });

  it("publishes the AI-populated record once the warning is acknowledged", async () => {
    const r = await publishRecord(clean({ origin: "ai" }), {
      slug: base.slug,
      publisher,
      acknowledgedWarnings: ["ai_populated"],
    });
    expect(r.status).toBe("write-path-pending");
  });

  it("detects a stale version and overwrites nothing (version_conflict)", async () => {
    const r = await publishRecord(clean(), { slug: base.slug, publisher, acknowledgedWarnings: [] }, 9);
    expect(r).toEqual({ status: "version_conflict", baseVersion: 4, latestVersion: 9 });
  });

  it("requires a signed-in publisher", async () => {
    const r = await publishRecord(clean(), { slug: base.slug, publisher: { id: "", name: "" }, acknowledgedWarnings: [] });
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") throw new Error("expected invalid");
    expect(r.errors.publisher).toBeDefined();
  });
});

describe("unpublishRecord", () => {
  const published = clean({ status: "published", publishedAt: "2026-12-10" });

  it("unpublishes a published record back to verified (deferred write)", async () => {
    const r = await unpublishRecord(published, { slug: base.slug, publisher, reason: "Correcting a sourcing error." });
    expect(r.status).toBe("write-path-pending");
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.transition.resultingStatus).toBe("verified");
    expect(r.transition.nextVersion).toBe(5);
  });

  it("refuses to unpublish a record that is not published (invalid_transition)", async () => {
    const r = await unpublishRecord(clean({ status: "verified" }), {
      slug: base.slug,
      publisher,
      reason: "x",
    });
    expect(r).toEqual({ status: "error", code: "invalid_transition" });
  });

  it("requires a reason", async () => {
    const r = await unpublishRecord(published, { slug: base.slug, publisher, reason: "   " });
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") throw new Error("expected invalid");
    expect(r.errors.reason).toBeDefined();
  });

  it("detects a stale version", async () => {
    const r = await unpublishRecord(published, { slug: base.slug, publisher, reason: "x" }, 10);
    expect(r.status).toBe("version_conflict");
  });
});

describe("discardChanges", () => {
  it("discards unpublished edits on a record that has a live version, reverting to verified", async () => {
    const r = await discardChanges(clean({ status: "needs_correction", publishedAt: "2026-12-10" }), {
      slug: base.slug,
      publisher,
    });
    expect(r.status).toBe("write-path-pending");
    if (r.status !== "write-path-pending") throw new Error("expected pending");
    expect(r.transition.resultingStatus).toBe("verified");
  });

  it("refuses when the record was never published (nothing to discard to)", async () => {
    const r = await discardChanges(clean({ status: "draft", publishedAt: undefined }), { slug: base.slug, publisher });
    expect(r).toEqual({ status: "error", code: "invalid_transition" });
  });

  it("refuses when the record is currently published (no pending edits to discard)", async () => {
    const r = await discardChanges(clean({ status: "published", publishedAt: "2026-12-10" }), {
      slug: base.slug,
      publisher,
    });
    expect(r).toEqual({ status: "error", code: "invalid_transition" });
  });
});

describe("publishQueue", () => {
  it("returns only verified records, in input order", () => {
    const records = [clean({ slug: "a", status: "verified" }), clean({ slug: "b", status: "draft" }), clean({ slug: "c", status: "verified" })];
    expect(publishQueue(records).map((r) => r.slug)).toEqual(["a", "c"]);
  });
});
