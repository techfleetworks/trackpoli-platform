import type { ErrorCode } from "@/services/politicians/recordErrorCodes";

// The §8.4 code → sentence table (ADR-0069). The service owns the closed code set (recordErrorCodes.ts); the
// feature layer owns the plain-language sentence each code maps to — copy lives in the feature layer, never in
// the service or ui/ primitives (usability-ux-universal-design). ADR-0066 Decision 2: the browser sees a
// mapped sentence, never a raw code or a stack message. Every editor that surfaces a write/transition failure
// reuses this one table, so the same failure reads the same way everywhere.
//
// The map is typed `Record<ErrorCode, string>`, so adding a code to the closed set without a sentence here is
// a compile error, and the completeness test proves every code resolves to a non-empty sentence.

export const ERROR_SENTENCES: Record<ErrorCode, string> = {
  version_conflict:
    "Someone else changed this record while you were editing. Nothing you entered was saved. Reload to see their version before saving again.",
  invalid_transition:
    "That step is not allowed from the record’s current state. Refresh the record and try the available action.",
  required_fields_missing: "Some required fields are still empty. Fill them in before saving.",
  must_tick_incomplete:
    "Every required check must be ticked before this record can move forward. Review the checklist.",
  open_flags: "This record still has unresolved flags. Resolve them before continuing.",
  reason_required: "This action needs a short reason. Add one and try again.",
  publish_blocked:
    "This record cannot be published yet. Clear the blocking items shown on the publish checklist first.",
  warning_not_acknowledged:
    "There are warnings to acknowledge before this can proceed. Review and confirm them first.",
  record_is_published:
    "This record is published. Unpublish it first to make this change.",
  record_is_cited:
    "This record is cited by others and cannot be removed. Replace or retire the citation first.",
  source_retired: "That source has been retired and can no longer be attached. Choose a current source.",
  manifesto_source_required: "A manifesto entry must cite its source. Add the source and try again.",
  restore_window_passed: "The window to restore this record has passed, so it can no longer be restored.",
  same_source: "That is already the source on this record. Choose a different one.",
  unknown_field: "That field is not one this record accepts. Refresh and try again.",
  not_a_must_tick_field: "That field is not a required check, so it cannot be ticked here.",
  not_authorised: "You do not have permission to do that.",
  not_found: "That record could not be found. It may have been moved or removed.",
};

/** Resolve a §8.4 code to its sentence. Total over the closed set; the typed map guarantees a hit. */
export function errorSentence(code: ErrorCode): string {
  return ERROR_SENTENCES[code];
}
