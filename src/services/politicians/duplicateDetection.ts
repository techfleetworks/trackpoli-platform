import type { PoliticianRecord } from "./politicianTypes";

// Duplicate detection for creating/editing a politician (§4.9, acceptance 6.2.2). Pure (no React, no DOM, no
// I/O — services AGENTS.md), so it is unit-testable in Node and runs identically in the form (pre-save warning)
// and in the write seam (authoritative guard). The spec: match full_name + office (plus fuzzy) against existing
// records and offer Open existing / Create anyway; the DB's own uniqueness key is (full_name, office,
// constituency) (§2). This module turns that into a ranked list of candidates with a confidence and a plain
// reason, so the UI can show the strongest match first and explain WHY it is flagged (usability-ux). It never
// blocks on its own — a human decides via Create anyway — it only surfaces likely matches.

/** How confident we are that the candidate duplicates an existing record. */
export type DuplicateConfidence = "exact" | "strong" | "possible";

/** The subset of a new record needed to look for duplicates. */
export interface DuplicateCandidate {
  readonly fullName: string;
  readonly office: string;
  /** Optional: when given, an exact (name, office, constituency) match is the DB's unique key (§2). */
  readonly constituency?: string;
}

export interface DuplicateMatch {
  readonly record: PoliticianRecord;
  readonly confidence: DuplicateConfidence;
  /** Plain-language reasons this was flagged (for the compare UI). */
  readonly reasons: readonly string[];
}

/** Normalize for comparison: lowercase, strip diacritics and punctuation, collapse whitespace. */
export function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // combining marks (diacritics)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Optimal string alignment distance: edit distance (insert/delete/substitute) plus adjacent transpositions
 * as a single edit, so a two-letter name typo ("Okonkwo" → "Okonwko") costs 1, not 2. Used by `similarity`
 * for human-name matching.
 */
export function osaDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const d: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) d[i][0] = i;
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); // adjacent transposition
      }
    }
  }
  return d[a.length][b.length];
}

/** Similarity ratio in [0,1]: 1 is identical, 0 is fully different. Empty-vs-empty is treated as identical. */
export function similarity(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  if (na === "" && nb === "") return 1;
  const max = Math.max(na.length, nb.length);
  if (max === 0) return 1;
  return 1 - osaDistance(na, nb) / max;
}

const RANK: Record<DuplicateConfidence, number> = { exact: 0, strong: 1, possible: 2 };

// Thresholds are deliberate and documented (not magic): an identical normalized name is always at least a
// strong match (same person, perhaps a second office entry); a near-identical name (typo-level) plus a
// broadly-matching office is also strong; a merely similar name is a possible match worth a human glance.
const NAME_STRONG = 0.9;
const OFFICE_STRONG = 0.6;
const NAME_POSSIBLE = 0.82;

/**
 * Rank existing records by how likely the candidate duplicates them, strongest first. Pure and non-mutating.
 * - `exact`  — normalized (full_name, office, constituency) all match: the DB unique key (§2).
 * - `strong` — identical normalized name, OR a near-identical name with a matching office.
 * - `possible` — a similar name worth a human comparison.
 * Records below the possible threshold are omitted. Returns `[]` when nothing is close.
 */
export function findLikelyDuplicates(
  candidate: DuplicateCandidate,
  existing: readonly PoliticianRecord[],
): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];

  for (const record of existing) {
    const nameScore = similarity(candidate.fullName, record.fullName);
    const officeScore = similarity(candidate.office, record.office);
    const sameName = normalize(candidate.fullName) === normalize(record.fullName);
    const sameOffice = normalize(candidate.office) === normalize(record.office);
    const sameConstituency =
      candidate.constituency !== undefined &&
      normalize(candidate.constituency) === normalize(record.constituency);

    const reasons: string[] = [];
    let confidence: DuplicateConfidence | null = null;

    if (sameName && sameOffice && sameConstituency) {
      confidence = "exact";
      reasons.push("Same name, office and constituency as an existing record.");
    } else if (sameName) {
      confidence = "strong";
      reasons.push("Same name as an existing record.");
      if (sameOffice) reasons.push("Same office.");
    } else if (nameScore >= NAME_STRONG && officeScore >= OFFICE_STRONG) {
      confidence = "strong";
      reasons.push("A very similar name and a matching office.");
    } else if (nameScore >= NAME_POSSIBLE) {
      confidence = "possible";
      reasons.push("A similar name to an existing record.");
    }

    if (confidence) matches.push({ record, confidence, reasons });
  }

  return matches.sort((a, b) => {
    const byRank = RANK[a.confidence] - RANK[b.confidence];
    if (byRank !== 0) return byRank;
    // Within a confidence band, the closer name first.
    return similarity(candidate.fullName, b.record.fullName) - similarity(candidate.fullName, a.record.fullName);
  });
}
