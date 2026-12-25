Feature: Publishing workspace and publish gate (Epic 6, §1, ADR-0066 G3)
  Publishing is a DISTINCT human step from verifying (six-status lifecycle, ADR-0051): a verified record is
  taken public by a deliberate publish decision that moves it verified → published. The publish seam binds the
  Phase 2 §8.3 functions — publish_checklist, publish_record, unpublish_record, discard_changes. Publishing is
  gated: only a verified record can be published; a pre-publish checklist of hard BLOCKS (missing required
  fields, no dated source, an unresolved source conflict) must be clear; every WARNING (an AI-populated record)
  must be acknowledged by a human; and a save against a stale version is refused so nothing is overwritten. The
  publisher's identity is captured. The data write path — the status change and the audit log — is Phase 2: the
  workspace records the decision and says plainly the record is not yet live.

  @audience:administrator-manager @usecase:publish-happy @category:happy @quality:functional @severity:critical
  Scenario: A clean verified record is published (deferred write), moving it to published
    Given a verified record with a dated source, no missing fields, and no unresolved conflict
    When the publisher chooses Publish
    Then the decision is recorded as moving the record to "published"
    And the publisher's identity is captured against the decision
    And the workspace says the record is not yet live because the write path is Phase 2

  @audience:administrator-manager @usecase:publish-verify-first @category:negative @quality:functional @severity:critical
  Scenario: A record that is not verified cannot be published
    Given a record that is still a draft
    When a publish is attempted
    Then publishing is refused as an invalid transition

  @audience:administrator-manager @usecase:publish-block @category:adverse @quality:compliance @severity:critical
  Scenario: A hard block prevents publishing
    Given a verified record with an unresolved source conflict
    Then the publish checklist shows the blocking reason
    And Publish stays disabled until the block is fixed

  @audience:administrator-manager @usecase:publish-source-missing @category:boundary @quality:functional @severity:high
  Scenario: A verified record with no dated source is blocked from publishing
    Given a verified record with no dated source attached
    Then the publish checklist blocks publication for a missing dated source

  @audience:administrator-manager @usecase:publish-ai-warning @category:edge @quality:compliance @severity:high
  Scenario: An AI-populated record must be acknowledged by a human before publishing
    Given a verified record that was populated by AI
    When the publisher has not acknowledged the AI-populated warning
    Then Publish stays disabled
    And publishing is refused until the warning is acknowledged

  @audience:administrator-manager @usecase:publish-ai-ack @category:happy @quality:functional @severity:medium
  Scenario: Acknowledging the warning allows the AI-populated record to be published
    Given a verified record that was populated by AI
    When the publisher acknowledges the AI-populated warning and chooses Publish
    Then the decision is recorded as moving the record to "published"

  @audience:administrator-manager @usecase:publish-conflict @category:concurrency @quality:reliability @severity:critical
  Scenario: A stale version is refused so a concurrent change is not overwritten
    Given a verified record whose stored version was bumped by someone else after this screen loaded
    When the publisher chooses Publish
    Then publishing is refused as a version conflict and nothing is overwritten

  @audience:administrator-manager @usecase:publish-identity @category:permission @quality:security @severity:high
  Scenario: Publishing requires a signed-in publisher whose identity is captured
    Given a publish submitted with no publisher identity
    When the decision is recorded
    Then it is refused because a signed-in publisher is required

  @audience:administrator-manager @usecase:unpublish-reason @category:error @quality:functional @severity:medium
  Scenario: Unpublishing a live record requires a reason
    Given a published record
    When an unpublish is attempted with no reason
    Then it is refused because a reason is required

  @audience:administrator-manager @usecase:unpublish-only-published @category:negative @quality:functional @severity:high
  Scenario: Only a published record can be unpublished
    Given a record that is verified but not published
    When an unpublish is attempted
    Then it is refused as an invalid transition

  @audience:administrator-manager @usecase:discard-happy @category:happy @quality:functional @severity:medium
  Scenario: Discarding unpublished edits reverts a record to its live version
    Given a record with unpublished edits that has a live published version
    When the publisher discards the changes
    Then the decision is recorded as reverting the record to "verified"

  @audience:administrator-manager @usecase:discard-no-live @category:boundary @quality:functional @severity:medium
  Scenario: A record that was never published has nothing to discard to
    Given a draft record that has never been published
    When a discard is attempted
    Then it is refused as an invalid transition
