Feature: Profile editor (Epic 6, §4.4)
  An administrator edits a politician's identity fields on the detail page's Profile tab. The editor adds the
  per-field trust controls the whole admin data engine depends on: a pronoun that is always set from a source
  and never inferred (defaults they/them), a per-field last-checked date, and a "mark unavailable" control so a
  missing field publishes as "unavailable" rather than blank. Validation and the publish-ready rules are
  authoritative in the service, not just the screen. Saving the change-set re-enters the record into review
  (verify, then publish, are separate human steps) — that data write path is Phase 2 (ADR-0055); until it lands
  the editor validates for real and says plainly the changes are not yet saved, rather than fake a success. The
  example politicians are fictional.

  @audience:administrator @usecase:profile-editor-open @category:happy @quality:functional @severity:high
  Scenario: The Profile editor opens seeded from the record, with visible labels
    Given an administrator opens a politician's Profile editor
    Then each identity field is seeded from the record and has a visible label
    And the pronoun field shows the person's recorded pronoun with the "never guessed" help

  @audience:administrator @usecase:profile-editor-required @category:negative @quality:functional @severity:high
  Scenario: Clearing a required identity field blocks the save with a per-field error
    Given an administrator has opened the Profile editor
    When they clear a required field such as the office and save
    Then that field shows a required error
    And the changes are not accepted

  @audience:administrator @usecase:profile-editor-lga @category:edge @quality:functional @severity:medium
  Scenario: The LGA field is required only for an LGA-level office
    Given an administrator opens the Profile editor for an LGA-level record
    Then the Local Government Area is a required field
    And it is not shown for a federal or state office

  @audience:administrator @usecase:profile-editor-unavailable @category:boundary @quality:functional @severity:high
  Scenario: An optional field can be marked unavailable instead of left blank
    Given an administrator has a blank optional field that is not yet marked unavailable
    Then the editor warns it is not ready to publish
    When the administrator marks it unavailable
    Then the warning clears and the field will publish as "unavailable", never blank

  @audience:administrator @usecase:profile-editor-pronoun @category:edge @quality:functional @severity:high
  Scenario: The pronoun is always one of the recorded values and defaults to they/them
    Given an administrator opens the Profile editor for a record with no pronoun set from a source
    Then the pronoun defaults to they/them
    And it can only be set to one of the recorded pronoun values, never guessed or left empty

  @audience:administrator @usecase:profile-editor-honest @category:boundary @quality:functional @severity:high
  Scenario: A valid save reports that the changes are not yet saved, rather than faking a success
    Given an administrator makes a valid edit and saves
    Then the editor reports that the changes are validated but not yet saved
    And it explains that saving re-enters the record into review via the data write path

  @audience:administrator @usecase:profile-editor-ai-badge @category:edge @quality:functional @severity:low
  Scenario: The AI-populated badge shows only when the record was AI-populated
    Given an administrator opens the Profile editor
    Then the AI-populated badge appears only when the record carries AI-populated fields
    And it states that AI-populated values are drafts and are never published without a human check

  @audience:assistive-tech @usecase:profile-editor-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field and trust control has a visible, associated label and errors are text
    Given an administrator opens the Profile editor
    Then each input, date and toggle has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone
