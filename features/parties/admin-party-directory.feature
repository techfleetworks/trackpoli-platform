Feature: Admin Party Directory (Epic 1.5)
  An administrator manages the party records behind the citizen-facing directory. The admin directory lists
  the party drafts with a derived source/verification status and a computed data-completeness score (both
  derived in one place, never set per screen), and supports live text search, Registration / Level / Source
  facets, a sort control and pagination. It renders explicit loading, empty, no-results and error states,
  and each row links to the party's draft (edit) and its public profile. The data is fixtures-backed this
  round (ADR-0038); real party data is imported from INEC later behind the same service seam. The screens
  are keyboard-operable with a visible focus and announce state to assistive technology.

  @audience:administrator @usecase:admin-directory-list @category:happy @quality:functional @severity:high
  Scenario: The directory lists every party with its derived status and completeness
    Given an administrator opens the admin Party Directory
    Then every party draft is listed
    And each row shows its registration status, derived source status and data-completeness
    And the result count reads the number of parties shown

  @audience:administrator @usecase:admin-directory-search @category:happy @quality:functional @severity:medium
  Scenario: Live search narrows the list by name or abbreviation
    Given an administrator is on the admin Party Directory
    When they type a name or abbreviation into the search field
    Then only the matching parties remain in the list
    And the result count updates to the number shown

  @audience:administrator @usecase:admin-directory-facets @category:happy @quality:functional @severity:medium
  Scenario: The Registration, Level and Source facets filter the list
    Given an administrator is on the admin Party Directory
    When they choose a registration status, a level of operation or a source status
    Then only parties matching every chosen facet remain

  @audience:administrator @usecase:admin-directory-sort @category:happy @quality:functional @severity:low
  Scenario: The list can be sorted by name, completeness or most recently updated
    Given an administrator is on the admin Party Directory
    When they choose a sort order
    Then the rows are ordered by that field

  @audience:administrator @usecase:admin-directory-no-results @category:negative @quality:functional @severity:medium
  Scenario: A filter combination that matches nothing shows a no-results state, not an error
    Given an administrator is on the admin Party Directory
    When they apply a search or facet that matches no party
    Then a no-results message is shown with a way to clear the filters
    And no error is reported

  @audience:administrator @usecase:admin-directory-empty @category:edge @quality:functional @severity:low
  Scenario: An empty register invites adding the first party
    Given the party register contains no parties
    When an administrator opens the admin Party Directory
    Then an empty state invites them to add the first party

  @audience:administrator @usecase:admin-directory-error-retry @category:adverse @quality:reliability @severity:medium
  Scenario: A failed load shows an error state that can be retried
    Given the party list cannot be loaded
    When an administrator opens the admin Party Directory
    Then an error state explains the failure and offers to try again
    And choosing try again re-requests the list

  @audience:anonymous @usecase:admin-directory-requires-session @category:permission @quality:security @severity:high
  Scenario: The directory data requires a signed-in administrator
    Given a caller without an administrator session
    When they request the admin party list endpoint
    Then no party data is returned

  @audience:administrator @usecase:admin-directory-open-record @category:happy @quality:functional @severity:medium
  Scenario: A row opens the party draft to edit or its public profile to view
    Given an administrator is on the admin Party Directory
    When they choose edit on a party row
    Then they are taken to that party's edit form
    And the row also offers to view that party's public profile

  @audience:assistive-tech @usecase:admin-directory-a11y @category:happy @quality:accessibility @severity:high
  Scenario: The directory is a semantic table with one page heading and an announced completeness meter
    Given an administrator opens the admin Party Directory
    Then the parties are presented as a table with a header cell for every column
    And the data-completeness value is exposed to assistive technology as a labelled meter
    And the page has exactly one first-level heading
