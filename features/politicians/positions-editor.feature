Feature: Positions editor (Epic 6, §4.6)
  An administrator manages a politician's stated positions on the detail page's Stances & record tab: a full
  CRUD list where each position carries an issue, a plain-language stance, a fact-or-opinion marker, an explicit
  "No verified position yet" toggle, and 0..n sourced, dated quotes that evidence it. The editor enforces the
  publish rules in the service: a position cannot be published without a dated source, which here means at least
  one quote that is both sourced (a valid http(s) URL) and dated. A position withheld as "No verified position
  yet" is blocked from publishing and shows publicly as that phrase, never blank. Saving re-enters the record
  into review (verify, then publish, are separate human steps) — that data write path is Phase 2 (ADR-0057);
  until it lands the editor validates for real and says plainly the changes are not yet saved, rather than fake
  a success. The example positions and quotes are fictional.

  @audience:administrator @usecase:positions-editor-open @category:happy @quality:functional @severity:high
  Scenario: The editor starts empty and can add a position
    Given an administrator opens a politician's Positions editor
    Then it shows that there are no positions yet
    And they can add a position with its fields and one empty quote

  @audience:administrator @usecase:positions-editor-crud @category:happy @quality:functional @severity:high
  Scenario: A position can be added and removed
    Given an administrator has added a position
    When they remove it
    Then the editor shows there are no positions again

  @audience:administrator @usecase:positions-editor-nested-quotes @category:happy @quality:functional @severity:high
  Scenario: Quotes can be added to and removed from a position
    Given an administrator has added a position with its one starting quote
    When they add another quote
    Then the position has two quotes
    And removing one leaves a single quote

  @audience:administrator @usecase:positions-editor-publish-rules @category:boundary @quality:functional @severity:high
  Scenario: A position is blocked from publishing until it has an issue, a stance and a dated-source quote
    Given an administrator has added a new, empty position
    Then the editor lists why it is not ready to publish, including the missing issue, stance and dated source
    When they add the issue, the stance, a quote source URL and the quote date
    Then the editor reports the position is ready to publish

  @audience:administrator @usecase:positions-editor-dated-source @category:boundary @quality:functional @severity:high
  Scenario: A quote source without a date does not satisfy the dated-source rule
    Given an administrator has added a position whose quote has a source URL but no date
    Then the editor still blocks it from publishing for the missing dated source

  @audience:administrator @usecase:positions-editor-no-verified @category:edge @quality:functional @severity:medium
  Scenario: A position marked "no verified position yet" is withheld, not published blank
    Given an administrator marks a position as having no verified position yet
    Then the editor reports it will publish as "No verified position yet", never blank
    And its stance field is disabled

  @audience:administrator @usecase:positions-editor-fact-opinion @category:edge @quality:functional @severity:medium
  Scenario: Every position carries the fact-or-opinion marker
    Given an administrator opens the Positions editor and adds a position
    Then the position has a fact-or-opinion marker
    And the editor explains that "fact" records what the subject verifiably stated

  @audience:administrator @usecase:positions-editor-issue-required @category:negative @quality:functional @severity:high
  Scenario: Saving is blocked when a position has no issue
    Given an administrator has added a position with a stance and a quote but no issue
    When they save
    Then the issue field explains it is required
    And the changes are not accepted

  @audience:administrator @usecase:positions-editor-honest @category:boundary @quality:functional @severity:high
  Scenario: A valid save reports the changes are not yet saved, rather than faking a success
    Given an administrator makes a valid position edit and saves
    Then the editor reports the changes are validated but not yet saved
    And it explains that saving re-enters the record into review via the data write path

  @audience:administrator @usecase:positions-editor-url-safety @category:negative @quality:security @severity:medium @security
  Scenario: A quote source is constrained to an http or https URL
    Given an administrator enters a quote source using an unsafe scheme such as "javascript:" or "ftp:"
    When they save
    Then the source is rejected and only http and https URLs are accepted

  @audience:assistive-tech @usecase:positions-editor-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field and control has a visible, associated label and errors are text
    Given an administrator opens the Positions editor
    Then each input, select, date and toggle has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone
