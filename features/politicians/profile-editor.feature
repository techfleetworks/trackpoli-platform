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
  Scenario: The AI-populated badge shows only for an AI origin, not an admin or imported one
    Given an administrator opens the Profile editor
    Then the AI-populated badge appears only when the record's origin is "ai"
    And a human-entered ("admin") or bulk-imported ("imported") record shows no AI-populated badge
    And when shown it states that AI-populated values are drafts and are never published without a human check

  @audience:administrator @usecase:profile-editor-error-code @category:error @quality:functional @severity:high
  Scenario: A write failure is shown as a plain sentence, never a raw error code
    Given a save fails with a fixed error code from the record framework's closed set
    Then the editor shows the plain-language sentence that code maps to
    And the raw code is never shown to the administrator
    And an unknown code could never reach the screen as if it were a known failure

  @audience:administrator @usecase:profile-editor-origin @category:boundary @quality:functional @severity:medium
  Scenario: Every record carries a provenance origin of admin, ai, or imported
    Given a politician record in the admin projection
    Then it records how its content was sourced as one of "admin", "ai", or "imported"
    And a value with no explicit origin is treated as human-entered "admin"
    And the provenance is an origin value, never an AI-or-not boolean, so a bulk import needs no new field

  @audience:assistive-tech @usecase:profile-editor-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field and trust control has a visible, associated label and errors are text
    Given an administrator opens the Profile editor
    Then each input, date and toggle has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone

  @audience:administrator @usecase:profile-editor-version @category:happy @quality:functional @severity:high
  Scenario: A valid save carries the version it read and the version a write will store
    Given an administrator makes a valid edit against the version the record was read at
    When they save
    Then the result carries that base version and the next version a successful write would store
    And it never claims the change was persisted

  @audience:administrator @usecase:profile-editor-conflict @category:concurrency @quality:reliability @severity:high
  Scenario: A save against a stale version is refused as a conflict, overwriting nothing
    Given another editor has already saved changes to the same record since it was opened
    When the administrator saves their edit against the version they read
    Then the editor reports that someone else changed the record
    And it states that nothing they entered was saved and nothing of the other editor's was overwritten
    And it does not report a save as successful

  @audience:administrator @usecase:profile-editor-conflict-order @category:edge @quality:functional @severity:medium
  Scenario: An invalid draft is rejected on its fields before any version conflict is considered
    Given an administrator clears a required field on a record whose stored version has moved on
    When they save
    Then the field error is reported, not a version conflict

  @audience:assistive-tech @usecase:profile-editor-conflict-a11y @category:edge @quality:accessibility @severity:high
  Scenario: The version-conflict notice is announced assertively as text
    Given a save is refused because another editor changed the record first
    Then the conflict notice is exposed as an alert so a screen reader announces it
    And its heading and explanation are text, not conveyed by colour alone
