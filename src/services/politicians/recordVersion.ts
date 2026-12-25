// Optimistic-locking vocabulary for the admin write-seams (ADR-0066 G1 / ADR-0067). The Phase 2 record
// framework makes a `version` number mandatory on every record and every write: "A save sends the version
// it read; if it is out of date the function returns version_conflict and the screen offers a merge
// prompt, and nothing is overwritten" (plan key design rule 5; §8.4 code `version_conflict`). This module
// is the ONE owner of that rule so every save seam adopts the same shape rather than re-inventing it — the
// seams and the UI depend down onto this, never re-implement the comparison.
//
// What is real now vs deferred: the RULE (compare the version the screen read against the latest stored
// version) is pure and implemented here, so a seam can detect a conflict the moment it is told the latest
// version. What is deferred to the Phase 2 write path is only the PERSISTENCE — fetching the latest version
// and writing the bumped one. Ticks and flags do not change the version (rule 6); create takes no version
// (it mints a new record), so only edits/transitions carry one.

/** A record's optimistic-locking version. Monotonic; +1 on every content/status change (never on ticks/flags). */
export type RecordVersion = number;

/**
 * The conflict result arm shared by every save/transition seam. Carried in each seam's result union so the
 * editor UI is built for concurrency from day one (the §8.4 conflict prompt). `baseVersion` is the version
 * the screen read and tried to save against; `latestVersion` is what the store holds now — the prompt
 * reloads the record at `latestVersion` and shows the differing fields.
 */
export interface VersionConflict {
  readonly status: "version_conflict";
  readonly baseVersion: RecordVersion;
  readonly latestVersion: RecordVersion;
}

/**
 * The optimistic-locking rule: a save is stale when the version the screen read is not the latest stored
 * version. Pure and total. This is the single comparison the Phase 2 `save_record`/transition functions
 * apply; implementing it here (not in each seam) keeps one owner of the rule.
 */
export function hasVersionConflict(baseVersion: RecordVersion, latestVersion: RecordVersion): boolean {
  return baseVersion !== latestVersion;
}

/** The version a successful write stores: exactly one more than the version the screen read (rule 5). */
export function nextVersion(baseVersion: RecordVersion): RecordVersion {
  return baseVersion + 1;
}

/** Construct the shared conflict arm. */
export function versionConflict(
  baseVersion: RecordVersion,
  latestVersion: RecordVersion,
): VersionConflict {
  return { status: "version_conflict", baseVersion, latestVersion };
}
