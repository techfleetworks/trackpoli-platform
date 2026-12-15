Feature: Edit a party's leadership (Epic 1.5)
  An administrator edits a party's officers and its governing organs on a dedicated editor, the deep-edit
  counterpart to the minimal inline rows on the Add/Edit form. Officers carry a role, an optional name
  (blank means a vacant or undocumented seat, stored as an explicit null, shown as a labelled placeholder),
  an assumed and a term-end date as published, and an optional link to one of the party's sources. Party
  organs are named and reorderable; their display order is normalised to a dense, 0-based sequence on save.
  Input is validated by the same shared schema the Add/Edit form uses, never a re-typed copy. Persistence is
  not wired yet (ADR-0052): saving validates and previews the record, and the editor says so.

  @audience:administrator @usecase:leadership-edit-happy @category:happy @quality:functional @severity:high
  Scenario: An administrator saves valid officers and organs
    Given an administrator is on the Leadership editor for a party
    When they add an officer with a role and name and a governing organ with a name
    And they save the leadership
    Then the values pass validation
    And they are returned to the party with a confirmation

  @audience:administrator @usecase:leadership-role-required @category:negative @quality:functional @severity:high
  Scenario: An officer without a role is blocked and reported inline
    Given an administrator is on the Leadership editor for a party
    When they add an officer with no role and save
    Then an inline error linked to that officer's role field is shown
    And they are not navigated away

  @audience:administrator @usecase:leadership-vacant-seat @category:boundary @quality:functional @severity:medium
  Scenario: An officer left unnamed is stored as an explicit vacant seat
    Given an administrator is on the Leadership editor for a party
    When they add an officer with a role but leave the name blank
    Then the name is stored as an explicit null
    And it renders as a labelled placeholder, never a blank

  @audience:administrator @usecase:leadership-source-link @category:edge @quality:functional @severity:medium
  Scenario: An officer fact can be linked to one of the party's sources
    Given an administrator is on the Leadership editor for a party that has sources
    When they link an officer to one of the party's sources
    Then that source is recorded against the officer
    And choosing "No source linked" stores an explicit null instead

  @audience:administrator @usecase:leadership-organ-order @category:edge @quality:functional @severity:medium
  Scenario: Reordered organs are saved in a dense, canonical order
    Given an administrator is on the Leadership editor for a party with several organs
    When they move an organ up or down and save
    Then the organs are stored in a dense, 0-based order matching the editor

  @audience:administrator @usecase:leadership-unknown-slug @category:negative @quality:functional @severity:low
  Scenario: Opening the leadership editor for an unknown party shows the not-found page
    Given an administrator requests the leadership editor for a slug that is not in the register
    Then the app responds with a not-found page
