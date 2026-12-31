import type { PoliticianRecord, RecordStatus } from "./politicianTypes";
import type { RecordVersion } from "./recordVersion";
import { hasVersionConflict, nextVersion, versionConflict, type VersionConflict } from "./recordVersion";
import type { ErrorCode } from "./recordErrorCodes";
import { isAiOrigin } from "./recordOrigin";

// The PUBLISH seam (Epic 6 / ADMIN_BUILD_SPEC §1, ADR-0066 G3). The reconciliation (ADR-0066) found the one
// genuine *missing* piece in the admin engine: `reviewWorkspace` stops at `verified`, and NO seam binds the
// Phase 2 §8.3 publishing functions — `publish_checklist`, `publish_record`, `unpublish_record`,
// `discard_changes`. This module is that seam. Under the six-status lifecycle (§1, ADR-0051) VERIFY AND
// PUBLISH ARE TWO DISTINCT HUMAN ACTIONS: verifying (reviewWorkspace) moves a record to `verified`;
// publishing is a separate deliberate step that moves `verified → published` and makes the record public.
//
// Like every editor seam (ADR-0054..0063) the signature is the contract and PERSISTENCE IS DEFERRED: each
// function validates/classifies for real and returns the literal discriminant `"write-path-pending"` without
// writing; the Phase 2 Supabase body (the real §8.3 functions + the status change + the audit log) replaces
// the deferred arm behind the same signature with no caller change. The seam reuses the three reconciled
// vocabularies rather than re-inventing them: optimistic locking (`version` / `version_conflict`,
// recordVersion.ts, ADR-0067), the fixed §8.4 error codes (recordErrorCodes.ts, ADR-0069 — the `error` arm
// carries a `code`, never ad-hoc prose), and `origin` (recordOrigin.ts, ADR-0068 — an AI-populated record is
// a publish WARNING to acknowledge). Pure (no React/DOM/Node I/O); the governance lives here once so the
// Phase 2 backend reuses it rather than re-deriving it.

// ─── publish_checklist ────────────────────────────────────────────────────────────────────────────────────

/**
 * A pre-publish BLOCK: a hard stop that makes the record un-publishable until it is fixed (§8.4
 * `publish_blocked`). Each block is derivable from the record projection, so the checklist is honest about
 * exactly why publishing is gated. The `reason` is a machine key; the feature layer owns the sentence.
 */
export type PublishBlockKey = "required_fields_missing" | "no_dated_source" | "unresolved_source_problem";

/**
 * A pre-publish WARNING: not a hard stop, but something a human must ACKNOWLEDGE before publishing (§8.4
 * `warning_not_acknowledged`). Publishing with an un-acknowledged warning fails; acknowledging it is a
 * deliberate human act, never a default.
 */
export type PublishWarningKey = "ai_populated";

export interface PublishChecklist {
  /** Hard stops. Non-empty ⇒ the record cannot be published (`publish_blocked`). */
  readonly blocks: readonly PublishBlockKey[];
  /** Soft stops. Each must be acknowledged before publishing (`warning_not_acknowledged`). */
  readonly warnings: readonly PublishWarningKey[];
}

/**
 * Compute the §8.3 `publish_checklist` for a record: the hard BLOCKS and the WARNINGS to acknowledge. Pure and
 * total, derived only from the list projection, so the same checklist the UI shows is the one the publish gate
 * enforces (defense in depth — a caller cannot publish past a block the UI merely greyed out).
 *
 * Blocks (each maps to `publish_blocked`):
 *  - `required_fields_missing` — the record still has missing required fields (P23).
 *  - `no_dated_source` — there is no cited source, or no last-checked date (nothing published without a dated
 *    source; mirrors the reviewer's `sourceAttachedDated` gate).
 *  - `unresolved_source_problem` — a source conflict / broken link is still open (never published over an
 *    unresolved conflict, §6.6.2).
 * Warnings (each maps to `warning_not_acknowledged`):
 *  - `ai_populated` — the record was predominantly AI-populated (`origin === "ai"`, ADR-0068); a human must
 *    confirm they have checked it before it goes public.
 */
export function derivePublishChecklist(record: PoliticianRecord): PublishChecklist {
  const blocks: PublishBlockKey[] = [];
  if (record.missingFields.length > 0) blocks.push("required_fields_missing");
  const hasDatedSource = record.sourceCount >= 1 && typeof record.lastCheckedAt === "string" && record.lastCheckedAt !== "";
  if (!hasDatedSource) blocks.push("no_dated_source");
  if (record.hasSourceProblem) blocks.push("unresolved_source_problem");

  const warnings: PublishWarningKey[] = [];
  if (isAiOrigin(record.origin)) warnings.push("ai_populated");

  return { blocks, warnings };
}

// ─── shared input / result shapes ─────────────────────────────────────────────────────────────────────────

/**
 * The publisher whose action is captured in the audit log, resolved from the session at the route and passed
 * down. A single shared shape so the page and the seam do not each re-declare it. (Mirrors `Reviewer`.)
 */
export interface Publisher {
  readonly id: string;
  readonly name: string;
}

/** Field-level input problems — the `invalid` layer (ADR-0066 Decision 2), distinct from the §8.4 code layer.
 *  The §8.4 codes `not_authorised` / `reason_required` are the Phase 2 backend's authoritative re-raise of the
 *  same conditions (defense in depth) and stay in the code vocabulary; the seam surfaces the input-shaped
 *  version here so the form can point at the field. */
export type PublishInvalidKey = "publisher" | "reason";
export type PublishErrors = Partial<Record<PublishInvalidKey, string>>;

/** A publish/unpublish/discard transition as it would be recorded, echoed back by the deferred write path. */
export interface PublishTransition {
  readonly slug: string;
  readonly publisherId: string;
  readonly publisherName: string;
  /** The status the record would move to (`published` for publish, `verified` for unpublish/discard). */
  readonly resultingStatus: RecordStatus;
  /** The version the successful write would store (exactly one more than the version the screen read). */
  readonly nextVersion: RecordVersion;
}

/** The shared result union for every publish-seam transition. `invalid` = field input problem; `error` =
 *  a §8.4 transition/business failure (carries a `code`, never prose, ADR-0069); `version_conflict` = a stale
 *  save (ADR-0067); `write-path-pending` = validated, nothing written (Phase 2 persists). */
export type PublishResult =
  | { readonly status: "invalid"; readonly errors: PublishErrors }
  | VersionConflict
  | { readonly status: "write-path-pending"; readonly transition: PublishTransition }
  | { readonly status: "error"; readonly code: ErrorCode };

/** Whether a verified record is clear to publish NOW: it is `verified` and the checklist has no blocks. Pure.
 *  Independent of the UI, so a caller that bypasses the greyed-out button still cannot publish past a block. */
export function canPublish(record: PoliticianRecord): boolean {
  return record.status === "verified" && derivePublishChecklist(record).blocks.length === 0;
}

function requirePublisher(publisher: Publisher): string | undefined {
  return publisher.id.trim() === "" || publisher.name.trim() === "" ? "A signed-in publisher is required." : undefined;
}

// ─── publish_record ───────────────────────────────────────────────────────────────────────────────────────

export interface PublishInput {
  readonly slug: string;
  readonly publisher: Publisher;
  /** The warning keys the publisher has explicitly acknowledged (§8.4 `warning_not_acknowledged`). */
  readonly acknowledgedWarnings: readonly PublishWarningKey[];
}

/**
 * §8.3 `publish_record`: move a `verified` record to `published`. Gates, in order (the Phase 2 body reuses
 * them — this is the governance, not just the button):
 *  - publisher identity is required (`invalid`; the backend re-raises as `not_authorised`).
 *  - only a `verified` record can be published — any other status is `invalid_transition` (verify first; a
 *    draft/awaiting_review/published/rejected record cannot be published here).
 *  - the publish checklist must have NO blocks, else `publish_blocked` (missing fields / no dated source /
 *    unresolved conflict).
 *  - every checklist WARNING must be acknowledged, else `warning_not_acknowledged`.
 *  - the version the screen read must be the latest, else `version_conflict` (nothing is overwritten).
 * On a clean pass returns `write-path-pending` with the transition (resulting status `published`, bumped
 * version) WITHOUT persisting. `latestVersion` defaults to the record's own version (the single-editor fixture
 * world never conflicts); the Phase 2 body passes the freshly-fetched latest so a concurrent publish is caught.
 */
export async function publishRecord(
  record: PoliticianRecord,
  input: PublishInput,
  latestVersion: RecordVersion = record.version,
): Promise<PublishResult> {
  const publisherError = requirePublisher(input.publisher);
  if (publisherError) return { status: "invalid", errors: { publisher: publisherError } };

  if (record.status !== "verified") return { status: "error", code: "invalid_transition" };

  const checklist = derivePublishChecklist(record);
  if (checklist.blocks.length > 0) return { status: "error", code: "publish_blocked" };

  const acknowledged = new Set(input.acknowledgedWarnings);
  if (checklist.warnings.some((w) => !acknowledged.has(w))) {
    return { status: "error", code: "warning_not_acknowledged" };
  }

  if (hasVersionConflict(record.version, latestVersion)) {
    return versionConflict(record.version, latestVersion);
  }

  return {
    status: "write-path-pending",
    transition: {
      slug: input.slug,
      publisherId: input.publisher.id,
      publisherName: input.publisher.name,
      resultingStatus: "published",
      nextVersion: nextVersion(record.version),
    },
  };
}

// ─── unpublish_record ─────────────────────────────────────────────────────────────────────────────────────

export interface UnpublishInput {
  readonly slug: string;
  readonly publisher: Publisher;
  /** Why the live record is being taken down — required (an unpublish is never silent). */
  readonly reason: string;
}

/**
 * §8.3 `unpublish_record`: take a `published` record back to `verified` (off the public site, facts intact).
 * Gates:
 *  - publisher identity required (`invalid`).
 *  - a reason is required (`invalid`; the backend re-raises as `reason_required`) — you do not pull a live
 *    record with no reason.
 *  - only a `published` record can be unpublished — any other status is `invalid_transition`.
 *  - the version the screen read must be the latest, else `version_conflict`.
 * Returns the record to `verified` (not `draft`): the facts were verified; unpublishing only removes the public
 * projection. NOTE: §8.4 `record_is_cited` (unpublishing a record other records cite) is a Phase 2 guard — the
 * `citations` table lands in Phase 2 (ADR-0066 G4), so it is reserved in the vocabulary and enforced by the
 * backend, not derivable from this list projection yet.
 */
export async function unpublishRecord(
  record: PoliticianRecord,
  input: UnpublishInput,
  latestVersion: RecordVersion = record.version,
): Promise<PublishResult> {
  const publisherError = requirePublisher(input.publisher);
  if (publisherError) return { status: "invalid", errors: { publisher: publisherError } };
  if (input.reason.trim() === "") return { status: "invalid", errors: { reason: "Give a reason for unpublishing." } };

  if (record.status !== "published") return { status: "error", code: "invalid_transition" };

  if (hasVersionConflict(record.version, latestVersion)) {
    return versionConflict(record.version, latestVersion);
  }

  return {
    status: "write-path-pending",
    transition: {
      slug: input.slug,
      publisherId: input.publisher.id,
      publisherName: input.publisher.name,
      resultingStatus: "verified",
      nextVersion: nextVersion(record.version),
    },
  };
}

// ─── discard_changes ──────────────────────────────────────────────────────────────────────────────────────

export interface DiscardInput {
  readonly slug: string;
  readonly publisher: Publisher;
}

/**
 * §8.3 `discard_changes`: drop the unpublished working edits on a record that HAS a live published version,
 * reverting to that version. Gates:
 *  - publisher identity required (`invalid`).
 *  - there must be a live published version to fall back to (`publishedAt` present), else `invalid_transition`
 *    — a record that was never published has nothing to discard *to* (discard the draft via delete instead).
 *  - a currently-`published` record (no pending edits in this projection) has nothing to discard →
 *    `invalid_transition`.
 *  - the version the screen read must be the latest, else `version_conflict`.
 * Returns the record to `verified` (the last good state behind the live version). What is DEFERRED to Phase 2:
 * detecting the pending draft delta (the list projection carries no draft-vs-live diff) and the §8.4
 * `restore_window_passed` policy (the time window to discard is a Phase 2 setting) — both are enforced by the
 * backend and reserved here, not guessed from the projection.
 */
export async function discardChanges(
  record: PoliticianRecord,
  input: DiscardInput,
  latestVersion: RecordVersion = record.version,
): Promise<PublishResult> {
  const publisherError = requirePublisher(input.publisher);
  if (publisherError) return { status: "invalid", errors: { publisher: publisherError } };

  const hasLiveVersion = typeof record.publishedAt === "string" && record.publishedAt !== "";
  if (!hasLiveVersion || record.status === "published") {
    return { status: "error", code: "invalid_transition" };
  }

  if (hasVersionConflict(record.version, latestVersion)) {
    return versionConflict(record.version, latestVersion);
  }

  return {
    status: "write-path-pending",
    transition: {
      slug: input.slug,
      publisherId: input.publisher.id,
      publisherName: input.publisher.name,
      resultingStatus: "verified",
      nextVersion: nextVersion(record.version),
    },
  };
}

/** The publish queue: records that have cleared review and are ready for the publish decision (`verified`),
 *  in input order. Pure. (Mirrors `reviewQueue`.) */
export function publishQueue(records: readonly PoliticianRecord[]): PoliticianRecord[] {
  return records.filter((r) => r.status === "verified");
}
