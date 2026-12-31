Feature: Admin Politicians list (Epic 6, §4.1)
  An administrator manages politician records from the Politicians list. Unlike the public Party Directory,
  this list reads the ADMIN projection (ADR-0052): it shows records in every lifecycle status — draft,
  awaiting review, verified, published, needs correction, rejected (ADR-0051) — with live text search and
  status/party/level quick filters, a result count, and the per-record trust signals an editor acts on
  (no sources, source issue, missing fields, AI-populated, an unavailable last-checked date). It is read-only
  in this slice: row selection and bulk actions ship with the write/workflow path in a later PR. The screen is
  a semantic table, keyboard-operable, and surfaces every trust signal as readable text, never by colour or a
  mouse-only tooltip. The example politicians are fictional; production admins add real records via Create.

  @audience:administrator @usecase:politicians-list @category:happy @quality:functional @severity:high
  Scenario: The list shows every politician record across all statuses on first load
    Given an administrator opens the Politicians list
    Then every politician record is listed regardless of its lifecycle status
    And the result count reads the number of records shown

  @audience:administrator @usecase:politicians-search @category:happy @quality:functional @severity:high
  Scenario: Live search narrows the list by name, office or constituency
    Given an administrator is on the Politicians list
    When they type a name, office or constituency into the search field
    Then only the matching records remain in the list
    And the result count updates to the number shown

  @audience:administrator @usecase:politicians-search-empty @category:negative @quality:functional @severity:medium
  Scenario: A search that matches nothing shows a helpful empty state, not an error
    Given an administrator is on the Politicians list
    When they search for text that matches no record
    Then the list is empty
    And a message explains that no politicians match and offers to clear the filters

  @audience:administrator @usecase:politicians-status-filter @category:happy @quality:functional @severity:medium
  Scenario: The status quick filter keeps only records in the chosen status
    Given an administrator is on the Politicians list
    When they choose a status quick filter
    Then only records in that status remain in the list
    And each status tab shows a count of records in that status

  @audience:administrator @usecase:politicians-clear-filters @category:edge @quality:functional @severity:medium
  Scenario: Clearing the filters from the empty state restores the full list
    Given an administrator has filtered the list down to no results
    When they choose to clear the filters
    Then every politician record is listed again

  @audience:assistive-tech @usecase:politicians-trust-signals @category:edge @quality:accessibility @severity:high
  Scenario: Trust signals are conveyed as text, not by colour or a mouse-only tooltip
    Given an administrator opens the Politicians list
    Then a record with no cited source shows a readable "No sources" marker
    And a record with missing required fields shows how many fields are missing as text
    And a record with no last-checked date shows "Unavailable" rather than a blank cell
    And an AI-populated record shows a readable "AI-populated" marker

  @audience:administrator @usecase:politicians-unavailable @category:boundary @quality:functional @severity:low
  Scenario: A missing value is shown as "unavailable", never invented or blank
    Given an administrator opens the Politicians list
    When a record has no last-checked date
    Then its Last checked cell reads "Unavailable"
