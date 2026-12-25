Feature: Promises editor (Epic 6, §4.5)
  An administrator manages a politician's promises on the detail page's Stances & record tab: a full CRUD list
  where each promise carries a status (Done / Under way / Stuck) with a reason, a date, a fact-or-opinion marker,
  a last-checked date, and a dated source. The editor enforces the publish rules in the service: a promise
  cannot be published without a dated source, and a row marked unavailable or with no source is blocked from
  publishing — "action is not completion", so Done means the promise was fulfilled, not merely worked on. The
  Done / Under way / Stuck rubric is still being decided, so the status definitions are interim and the editor
  always captures a reason. Saving re-enters the record into review (verify, then publish, are separate human
  steps) — that data write path is Phase 2 (ADR-0056); until it lands the editor validates for real and says
  plainly the changes are not yet saved, rather than fake a success. The example promises are fictional.

  @audience:administrator @usecase:promises-editor-open @category:happy @quality:functional @severity:high
  Scenario: The editor starts empty and can add a promise
    Given an administrator opens a politician's Promises editor
    Then it shows that there are no promises yet
    And they can add a promise with its fields

  @audience:administrator @usecase:promises-editor-crud @category:happy @quality:functional @severity:high
  Scenario: A promise can be added and removed
    Given an administrator has added a promise
    When they remove it
    Then the editor shows there are no promises again

  @audience:administrator @usecase:promises-editor-publish-rules @category:boundary @quality:functional @severity:high
  Scenario: A promise is blocked from publishing until it has text and a dated source
    Given an administrator has added a new, empty promise
    Then the editor lists why it is not ready to publish, including the missing text and source
    When they add the promise text, a source URL and the source date
    Then the editor reports the promise is ready to publish

  @audience:administrator @usecase:promises-editor-dated-source @category:boundary @quality:functional @severity:high
  Scenario: A source without a date does not satisfy the dated-source rule
    Given an administrator has added a promise with text and a source URL but no source date
    Then the editor still blocks it from publishing for the missing source date

  @audience:administrator @usecase:promises-editor-unavailable @category:edge @quality:functional @severity:medium
  Scenario: A promise marked unavailable is withheld, not published blank
    Given an administrator marks a promise unavailable
    Then the editor reports it will publish as "unavailable", never blank
    And its text field is disabled

  @audience:administrator @usecase:promises-editor-status-rubric @category:edge @quality:functional @severity:medium
  Scenario: Status definitions are interim and a reason is always captured
    Given an administrator opens the Promises editor
    Then it states the Done / Under way / Stuck rubric is still being decided
    And each promise has a field to record the reason for its status

  @audience:administrator @usecase:promises-editor-bad-source @category:negative @quality:functional @severity:high
  Scenario: A malformed source URL is rejected on save
    Given an administrator enters a source that is not a valid http(s) URL
    When they save
    Then the source field explains a valid URL is required
    And the changes are not accepted

  @audience:administrator @usecase:promises-editor-honest @category:boundary @quality:functional @severity:high
  Scenario: A valid save reports the changes are not yet saved, rather than faking a success
    Given an administrator makes a valid edit and saves
    Then the editor reports the changes are validated but not yet saved
    And it explains that saving re-enters the record into review via the data write path

  @audience:administrator @usecase:promises-editor-url-safety @category:negative @quality:security @severity:medium @security
  Scenario: A promise source is constrained to an http or https URL
    Given an administrator enters a promise source using an unsafe scheme such as "javascript:" or "ftp:"
    When they save
    Then the source is rejected and only http and https URLs are accepted

  @audience:assistive-tech @usecase:promises-editor-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field and control has a visible, associated label and errors are text
    Given an administrator opens the Promises editor
    Then each input, select, date and toggle has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone

  @audience:administrator @usecase:promises-editor-error-code @category:error @quality:functional @severity:high
  Scenario: A write-path failure shows the shared sentence for its §8.4 code, never a raw code
    Given the promises save write path fails with the error code "not_authorised"
    When the failure is shown to the administrator
    Then the administrator sees the shared sentence mapped from that code
    And the raw code is never shown
    And the save button is re-enabled
