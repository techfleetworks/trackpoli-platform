Feature: Timeline / Career editor (Epic 6, §4.7)
  An administrator manages a politician's career and record events on the detail page's Identity & career tab: a
  full CRUD list where each event carries when it happened, a type (took office, won/lost election, changed
  party, legal/integrity, entered politics, pre-political, other), a description, a fact-or-opinion marker, a
  dated source, and a "worth checking" flag. The editor enforces the publish rules in the service: a timeline
  event cannot be published without a dated source. The "worth checking" flag is a reader-facing editorial
  marker, NOT an admin to-do — a flagged event is still published, with the flag. Party bands on the public
  timeline come from the politician's party affiliations, not from this editor. Saving re-enters the record into
  review (verify, then publish, are separate human steps) — that data write path is Phase 2 (ADR-0058); until
  it lands the editor validates for real and says plainly the changes are not yet saved, rather than fake a
  success. The example events are fictional.

  @audience:administrator @usecase:timeline-editor-open @category:happy @quality:functional @severity:high
  Scenario: The editor starts empty and can add an event
    Given an administrator opens a politician's Timeline editor
    Then it shows that there are no timeline events yet
    And they can add an event with its fields

  @audience:administrator @usecase:timeline-editor-crud @category:happy @quality:functional @severity:high
  Scenario: An event can be added and removed
    Given an administrator has added a timeline event
    When they remove it
    Then the editor shows there are no timeline events again

  @audience:administrator @usecase:timeline-editor-publish-rules @category:boundary @quality:functional @severity:high
  Scenario: An event is blocked from publishing until it has a when, an event and a dated source
    Given an administrator has added a new, empty timeline event
    Then the editor lists why it is not ready to publish, including the missing when, event and source
    When they add the when, the event description, a source URL and the source date
    Then the editor reports the event is ready to publish

  @audience:administrator @usecase:timeline-editor-dated-source @category:boundary @quality:functional @severity:high
  Scenario: A source without a date does not satisfy the dated-source rule
    Given an administrator has added an event with a when, an event and a source URL but no source date
    Then the editor still blocks it from publishing for the missing source date

  @audience:administrator @usecase:timeline-editor-worth-checking @category:edge @quality:functional @severity:high
  Scenario: The "worth checking" flag is a reader marker and does not block publishing
    Given an administrator has a complete, publishable timeline event
    When they flag it "worth checking" for readers
    Then the editor still reports the event is ready to publish
    And the flag is described as a reader-facing marker, not an admin to-do

  @audience:administrator @usecase:timeline-editor-event-types @category:edge @quality:functional @severity:medium
  Scenario: Every event carries a type from the fixed set, including party change
    Given an administrator adds a timeline event
    Then they can choose its type from the fixed set including "Changed party"

  @audience:administrator @usecase:timeline-editor-required @category:negative @quality:functional @severity:high
  Scenario: Saving is blocked when the when or the event is missing
    Given an administrator has added a timeline event with no when and no event
    When they save
    Then the editor explains the when and the event are required
    And the changes are not accepted

  @audience:administrator @usecase:timeline-editor-honest @category:boundary @quality:functional @severity:high
  Scenario: A valid save reports the changes are not yet saved, rather than faking a success
    Given an administrator makes a valid timeline edit and saves
    Then the editor reports the changes are validated but not yet saved
    And it explains that saving re-enters the record into review via the data write path

  @audience:administrator @usecase:timeline-editor-url-safety @category:negative @quality:security @severity:medium @security
  Scenario: A timeline source is constrained to an http or https URL
    Given an administrator enters a timeline source using an unsafe scheme such as "javascript:" or "ftp:"
    When they save
    Then the source is rejected and only http and https URLs are accepted

  @audience:assistive-tech @usecase:timeline-editor-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field and control has a visible, associated label and errors are text
    Given an administrator opens the Timeline editor
    Then each input, select, date and toggle has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone
