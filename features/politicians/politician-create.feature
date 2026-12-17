Feature: Create politician + duplicate detection (Epic 6, §4.2 / §4.9)
  An administrator adds a new politician as a draft. The form collects the required set — full name, office,
  level and location, pronoun (defaults they/them, never inferred), and a primary source — validates it, and
  runs duplicate detection against existing records before saving (acceptance 6.2.2). A likely duplicate shows
  a compare panel with Open existing / Create anyway. Validation and duplicate detection are authoritative in
  the service, not just the screen. Persisting the draft is the Phase 2 data write path (ADR-0054); until it
  lands the form validates and de-duplicates for real and says plainly that the record is not yet saved, rather
  than fake a success. The example politicians are fictional; production admins add real records.

  @audience:administrator @usecase:politician-create-open @category:happy @quality:functional @severity:high
  Scenario: The create form collects the required fields with visible labels
    Given an administrator opens the Create politician form
    Then it asks for the full name, office, level, constituency, state, pronoun and a primary source
    And the pronoun defaults to they/them

  @audience:administrator @usecase:politician-create-validation @category:negative @quality:functional @severity:high
  Scenario: Submitting an incomplete form shows a clear error on each missing field
    Given an administrator is on the Create politician form
    When they submit without filling the required fields
    Then each missing field shows a plain-language error
    And the form is not submitted

  @audience:administrator @usecase:politician-create-source @category:boundary @quality:functional @severity:high
  Scenario: A primary source is required and must be a valid http(s) URL
    Given an administrator has filled the record but left the primary source blank or invalid
    When they submit
    Then the primary source field explains that a valid source URL is required

  @audience:administrator @usecase:politician-create-lga @category:edge @quality:functional @severity:medium
  Scenario: The LGA is required only for an LGA-level office
    Given an administrator sets the level to LGA
    Then the Local Government Area becomes a required field
    And it is not required for federal or state offices

  @audience:administrator @usecase:politician-create-duplicate @category:adverse @quality:functional @severity:high
  Scenario: A likely duplicate is detected before saving and offers a comparison
    Given an administrator enters a name and office that match an existing record
    When they submit
    Then a "possible duplicate found" panel lists the matching record with its confidence
    And it offers to open the existing record or to create this one anyway

  @audience:administrator @usecase:politician-create-anyway @category:edge @quality:functional @severity:medium
  Scenario: The administrator can create anyway when the match is a genuinely different person
    Given a possible duplicate has been shown
    When the administrator chooses to create anyway
    Then the record passes the duplicate check and proceeds

  @audience:administrator @usecase:politician-create-honest @category:boundary @quality:functional @severity:high
  Scenario: A validated record reports that it is not yet saved, rather than faking a success
    Given an administrator submits a complete, non-duplicate record
    Then the screen reports that the draft is validated but not yet saved
    And it explains that saving arrives with the data write path

  @audience:administrator @usecase:politician-create-url-safety @category:negative @quality:security @severity:medium @security
  Scenario: The primary source is constrained to an http or https URL
    Given an administrator enters a primary source using an unsafe scheme such as "javascript:" or "ftp:"
    When they submit
    Then the record is rejected with a source error
    And only http and https URLs are accepted

  @audience:assistive-tech @usecase:politician-create-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field has a visible, associated label and errors are announced
    Given an administrator opens the Create politician form
    Then each input has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone

  @audience:administrator @usecase:politician-create-error-code @category:error @quality:functional @severity:high
  Scenario: A write-path failure shows the shared sentence for its §8.4 code, never a raw code
    Given the create write path fails with the error code "not_authorised"
    When the failure is shown to the administrator
    Then the administrator sees the shared sentence mapped from that code
    And the raw code is never shown
    And the submit button is re-enabled
