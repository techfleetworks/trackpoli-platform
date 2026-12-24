Feature: Bulk operations over selected records (Epic 6, §4.13)
  An administrator selects records in the Politicians list and runs a bulk action — Send to review, Change party,
  or Delete — with partial-failure handling (6.5). A bulk job is not all-or-nothing: every record is judged
  independently, an ineligible one is skipped with a reason and never changed, and a real run reports each
  record's success or failure so the failed ones can be retried. A bulk change touches only the intended records
  and fields. A party change is dated and sourced and couples a "party change" timeline event so the party field
  and the public timeline never drift (§6a). The data write path is Phase 2 (ADR-0064): the bar previews the
  plan, records the decision, and says plainly that nothing is saved yet.

  @audience:administrator @usecase:bulk-send-review @category:happy @quality:functional @severity:high
  Scenario: Send to review skips records that are not drafts
    Given an administrator selects a draft record and a published record
    When they choose Send to review
    Then the draft is eligible and the published record is skipped with a reason
    And committing says nothing is saved yet

  @audience:administrator @usecase:bulk-change-party-source @category:error @quality:security @severity:high
  Scenario: A party change needs a valid http(s) source and a date
    Given an administrator selects a record to change party
    When they choose a party but give no valid source
    Then the change is refused because a dated, sourced source is required

  @audience:administrator @usecase:bulk-change-party-timeline @category:happy @quality:compliance @severity:high
  Scenario: A bulk party change couples a dated, sourced timeline event
    Given an administrator changes the party of a record with a valid source and date
    Then the change couples a "party change" timeline event that is dated, sourced and worth-checking

  @audience:administrator @usecase:bulk-change-party-skip @category:boundary @quality:functional @severity:medium
  Scenario: A record already in the target party is skipped
    Given an administrator selects a record already in the target party
    When they change party to that same party
    Then the record is skipped because it is already in that party

  @audience:administrator @usecase:bulk-delete-published @category:adverse @quality:compliance @severity:high
  Scenario: A published record cannot be bulk-deleted
    Given an administrator selects a published record
    When they choose Delete
    Then the published record is skipped because it must be unpublished first

  @audience:administrator @usecase:bulk-delete-recoverable @category:happy @quality:functional @severity:medium
  Scenario: Deleted records are recoverable
    Given an administrator deletes a draft record in bulk
    Then the confirmation says the record goes to Recently deleted and can be restored

  @audience:administrator @usecase:bulk-partial-failure @category:concurrency @quality:reliability @severity:high
  Scenario: A run reports per-record outcomes and offers only failures for retry
    Given a bulk run where one record succeeded, one failed and one was skipped
    Then the summary counts one succeeded, one failed and one skipped
    And only the failed record is offered for retry

  @audience:administrator @usecase:bulk-empty @category:empty-overflow @quality:functional @severity:low
  Scenario: A bulk action on no selection cannot run
    Given no records are selected
    When a bulk action is planned
    Then it is a fatal error because no records are selected

  @audience:administrator @usecase:bulk-only-intended @category:negative @quality:functional @severity:high
  Scenario: A bulk change touches only the selected records
    Given an administrator selects two of several records
    When they run a bulk action
    Then only the two selected records are in the plan
