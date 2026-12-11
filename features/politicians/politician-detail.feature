Feature: Admin politician detail shell (Epic 6, §4.3)
  An administrator opens one politician record from the list and sees the grouped, progressive-disclosure IA
  (ADR-0053): three primary tabs — Overview, Identity & career, Stances & record. The Overview is live: a
  needs-attention strip of fixable items derived from the record (missing source, no sources, missing fields,
  a reviewer correction, unverified facts), shown separately and calmly from an informational reader-flags
  note. This slice is a read-only SHELL: the per-section editors, the Sources rail and the History log arrive
  in later PRs, so each section renders an honest "not yet available" state and the screen offers no control it
  cannot yet perform. The example politicians are fictional; production admins add real records via Create.

  @audience:administrator @usecase:politician-detail-open @category:happy @quality:functional @severity:high
  Scenario: Opening a record from the list shows its detail with the grouped IA
    Given an administrator selects a politician from the list
    Then the record's name and current status are shown as a heading
    And the primary tabs Overview, Identity & career, and Stances & record are available
    And a link returns to the Politicians list

  @audience:administrator @usecase:politician-detail-unknown @category:negative @quality:functional @severity:high
  Scenario: An unknown record is a 404, not a broken or empty page
    Given an administrator opens a detail URL whose slug matches no record
    Then the page responds as not found

  @audience:administrator @usecase:politician-detail-overview @category:happy @quality:functional @severity:high
  Scenario: The Overview lists the fixable items that need an editor's attention
    Given an administrator opens a record that has missing fields and is not yet verified
    Then the needs-attention strip lists the missing required fields
    And it states that the facts have not been verified yet

  @audience:administrator @usecase:politician-detail-clean @category:boundary @quality:functional @severity:medium
  Scenario: A complete, sourced, verified record reports that nothing needs attention
    Given an administrator opens a published record that is fully sourced and verified
    Then the needs-attention strip reports that nothing needs attention

  @audience:administrator @usecase:politician-detail-reader-flags @category:edge @quality:functional @severity:medium
  Scenario: Reader flags are shown separately from the editor's task list
    Given an administrator opens a politician record
    Then the reader-flags note is a separate, informational section
    And it is not mixed into the needs-attention tasks

  @audience:administrator @usecase:politician-detail-sections @category:edge @quality:functional @severity:medium
  Scenario: Sections that have no editor yet say so plainly, with no fake controls
    Given an administrator opens a politician record
    When they open the Identity & career tab
    Then each section shows a "not yet available" note
    And no edit, save or publish control is offered

  @audience:administrator @usecase:politician-detail-unavailable @category:boundary @quality:functional @severity:low
  Scenario: A missing last-checked date is shown as "Unavailable", never blank
    Given an administrator opens a record with no last-checked date
    Then the detail shows "Last checked: Unavailable"

  @audience:assistive-tech @usecase:politician-detail-tabs @category:edge @quality:accessibility @severity:high
  Scenario: The grouped navigation is operable by keyboard and screen reader
    Given an administrator opens a politician record
    Then the primary tabs expose a tablist with the correct roles and selected state
    And moving to a primary tab reveals its sub-sections
