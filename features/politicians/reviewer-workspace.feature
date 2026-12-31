Feature: Reviewer workspace and verification checklist (Epic 6, §4.12)
  A reviewer works a verification checklist against a record awaiting review and records one of three decisions
  — Verify, Needs correction, or Reject — with their identity captured (6.6.1). Under the six-status lifecycle
  (ADR-0051) VERIFY AND PUBLISH ARE DISTINCT HUMAN ACTIONS: verifying moves a record awaiting_review → verified
  and never makes it public. Verify is gated: it is available only when every checklist item passes and any
  source conflict is resolved (conflicts are never auto-resolved, §6.6.2). Returning or rejecting needs a reason.
  The data write path — the reviews row, the status change, the audit log — is Phase 2 (ADR-0063): the workspace
  records the decision and says plainly that nothing is saved yet.

  @audience:administrator-manager @usecase:review-verify @category:happy @quality:functional @severity:critical
  Scenario: A reviewer verifies a clean record, moving it to verified (not published)
    Given a record awaiting review with a dated source and no unresolved conflict
    When the reviewer affirms every checklist item and chooses Verify
    Then the decision is recorded as moving the record to "verified"
    And the record is not published
    And the reviewer's identity is captured against the decision

  @audience:administrator-manager @usecase:review-verify-gate @category:negative @quality:functional @severity:high
  Scenario: Verify is refused until every checklist item passes
    Given a record awaiting review with one checklist item not yet affirmed
    When the reviewer chooses Verify
    Then verifying is refused because every checklist item must pass first

  @audience:administrator-manager @usecase:review-conflict @category:adverse @quality:compliance @severity:critical
  Scenario: An unresolved source conflict blocks verifying
    Given a record awaiting review that has an unresolved source conflict
    Then the "no unresolved conflict" checklist item cannot be affirmed
    And verifying is refused even if every other item is affirmed

  @audience:administrator-manager @usecase:review-source-missing @category:boundary @quality:functional @severity:high
  Scenario: A missing dated source blocks verifying
    Given a record awaiting review with no dated source attached
    Then the "source attached and dated" checklist item cannot be affirmed
    And verifying is refused

  @audience:administrator-manager @usecase:review-identity @category:permission @quality:security @severity:high
  Scenario: A review requires a signed-in reviewer whose identity is captured
    Given a review submitted with no reviewer identity
    When the decision is recorded
    Then it is refused because a signed-in reviewer is required

  @audience:administrator-manager @usecase:review-return-reason @category:error @quality:functional @severity:medium
  Scenario: Returning a record for correction requires a reason
    Given a record awaiting review
    When the reviewer chooses Needs correction without giving a reason
    Then it is refused because a reason is required

  @audience:administrator-manager @usecase:review-return @category:happy @quality:functional @severity:medium
  Scenario: A reviewer returns a record for correction with a reason
    Given a record awaiting review
    When the reviewer gives a reason and chooses Needs correction
    Then the decision is recorded as moving the record to "needs_correction"

  @audience:administrator-manager @usecase:review-wrong-status @category:negative @quality:functional @severity:medium
  Scenario: Only a record awaiting review can be reviewed
    Given a record that is already published
    When a review decision is submitted for it
    Then it is refused because only a record awaiting review can be reviewed

  @audience:administrator-manager @usecase:review-honest @category:edge @quality:reliability @severity:high
  Scenario: The workspace never claims a save that did not happen
    Given a reviewer records any decision
    Then the workspace reports that nothing is saved yet
    And it states that verifying never publishes a record

  @audience:administrator-manager @usecase:review-error-code @category:error @quality:functional @severity:high
  Scenario: A write-path failure shows the shared sentence for its §8.4 code, never a raw code
    Given the review write path fails with the error code "not_authorised"
    When the failure is shown to the reviewer
    Then the reviewer sees the shared sentence mapped from that code
    And the raw code is never shown

  @audience:administrator-manager @usecase:review-unexpected @category:adverse @quality:reliability @severity:medium
  Scenario: An unexpected failure shows a neutral message, not a fabricated code
    Given the review submission throws an unexpected error
    When the failure is shown to the reviewer
    Then the reviewer sees a neutral "could not be recorded" message
    And no specific §8.4 code is claimed
