Feature: Add and edit a party (Epic 1.5)
  An administrator creates and edits a party draft through a sectioned form (Identity, Registration,
  Ideology & platform, Leadership, Structure, Electoral record, Coalitions, Sources). Input is validated by
  one shared schema at the edge: free text is trimmed and length-bounded, and controlled fields come from
  fixed vocabularies, never free text. A missing optional value is stored as an explicit null (a labelled
  placeholder in the UI), never a blank. Ideology and position are stored and labelled as the party's own
  self-description, not TrackPoli's assessment. Persistence is not wired yet (ADR-0038): saving validates and
  previews the record, and the form says so rather than implying a database write.

  @audience:administrator @usecase:party-add-happy @category:happy @quality:functional @severity:high
  Scenario: An administrator adds a party with the required identity and registration fields
    Given an administrator is on the Add Party form
    When they enter the full name, common name and abbreviation and choose a registration status and level
    And they save the party
    Then the values pass validation
    And they are returned to the Party Directory with a confirmation

  @audience:administrator @usecase:party-add-validation @category:negative @quality:functional @severity:high
  Scenario: Saving with required fields missing is blocked and reported inline
    Given an administrator is on the Add Party form
    When they save without entering the required identity fields
    Then each missing required field shows an inline error linked to it
    And they are not navigated away

  @audience:administrator @usecase:party-missing-values-explicit @category:boundary @quality:functional @severity:medium
  Scenario: Optional fields left blank are stored as explicit missing values, not empty text
    Given an administrator is on the Add Party form
    When they leave an optional field such as membership figures blank
    Then that field is stored as an explicit null
    And the directory and profile render it as a labelled placeholder, never a blank

  @audience:administrator @usecase:party-controlled-vocab @category:edge @quality:functional @severity:medium
  Scenario: Controlled fields are chosen from fixed vocabularies, never free text
    Given an administrator is editing a party
    When they set the registration status, level, source status or results-import status
    Then each value is chosen from the central controlled vocabulary

  @audience:administrator @usecase:party-coalition-active-no-end @category:edge @quality:functional @severity:medium
  Scenario: An active coalition cannot carry an end date
    Given an administrator is editing a party with a coalition marked active
    When they give that coalition an end date and save
    Then validation rejects the end date on that coalition
    And an active and a historical coalition remain distinct states

  @audience:administrator @usecase:party-self-described @category:boundary @quality:compliance @severity:high
  Scenario: Ideology and position are labelled as party self-described
    Given an administrator is on the Ideology and platform section
    Then the stated position is labelled as the party's own self-description, not TrackPoli's assessment

  @audience:administrator @usecase:party-edit-prefill @category:happy @quality:functional @severity:medium
  Scenario: Editing an existing party prefills every section from its draft
    Given a party draft exists
    When an administrator opens that party's edit form
    Then every section is prefilled from the draft, missing values included as explicit placeholders

  @audience:administrator @usecase:party-edit-unknown @category:negative @quality:functional @severity:low
  Scenario: Editing an unknown party slug shows the not-found page
    Given an administrator requests the edit form for a slug that is not in the register
    Then the app responds with a not-found page

  @audience:administrator @usecase:party-draft-seam-honest @category:boundary @quality:functional @severity:medium
  Scenario: The form states that saving does not persist yet
    Given an administrator is on the Add or Edit Party form
    Then a notice explains that party data is imported later and the save does not persist yet

  @audience:assistive-tech @usecase:party-form-a11y @category:happy @quality:accessibility @severity:high
  Scenario: Every field is labelled and its error is linked, with one page heading
    Given an administrator opens the Add Party form
    Then every input has a programmatically associated label
    And a field error is linked to its input and the field is marked invalid
    And the page has exactly one first-level heading
