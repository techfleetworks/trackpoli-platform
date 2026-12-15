Feature: Manage a party's sources and verification (Epic 1.5)
  An administrator manages the sources every claim-bearing fact cites: editing each source, marking a source
  verified, and recording corrections. Verifying a source stamps today's date and moves its status to
  official; nothing else about the source changes. Corrections are an append-only audit trail — a note is
  added and the prior history is preserved in order; nothing is ever edited or removed. A correction note is
  validated at the edge before it is appended. Input is validated by the same shared schema the Add/Edit
  form uses. Persistence is not wired yet (ADR-0052): changes validate and preview the record, and the
  manager says so.

  @audience:administrator @usecase:sources-edit-happy @category:happy @quality:functional @severity:high
  Scenario: An administrator saves a valid sources list
    Given an administrator is on the Sources and verification manager for a party
    When they edit a source's title and status and save the sources
    Then the values pass validation
    And they are returned to the party with a confirmation

  @audience:administrator @usecase:sources-verify @category:happy @quality:functional @severity:high
  Scenario: Verifying a source stamps the date and marks it official
    Given an administrator is on the Sources and verification manager for a party
    When they verify a source that was awaiting review
    Then the source's last-verified date is set to today
    And its status becomes official
    And no other field of the source changes

  @audience:administrator @usecase:sources-correction-append-only @category:boundary @quality:compliance @severity:high
  Scenario: A correction is appended to the audit trail and never overwrites prior history
    Given a source already has one recorded correction
    When an administrator records a second correction with a note
    Then the new correction is added after the first
    And the first correction is preserved unchanged

  @audience:administrator @usecase:sources-correction-note-required @category:negative @quality:functional @severity:medium
  Scenario: A correction with an empty note is rejected at the edge
    Given an administrator is recording a correction on a source
    When they submit an empty note
    Then the correction is rejected with an inline error
    And no entry is added to the audit trail

  @audience:administrator @usecase:sources-bad-url @category:negative @quality:functional @severity:medium
  Scenario: A source with a malformed URL is blocked on save
    Given an administrator is on the Sources and verification manager for a party
    When they enter a source URL that is not a valid URL and save
    Then validation rejects the URL on that source
    And they are not navigated away

  @audience:administrator @usecase:sources-missing-verified-placeholder @category:boundary @quality:functional @severity:low
  Scenario: A source that was never verified shows an explicit placeholder
    Given a source has never been verified
    Then its last-verified date renders as "Never verified", not a blank
