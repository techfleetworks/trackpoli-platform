Feature: Cross-party corrections queue (Epic 1.5)
  An administrator works a single cross-party list of every source that still needs editorial attention —
  every source whose status is missing or awaiting review, across all parties. The queue is a derived read
  over the party drafts, never a stored list: a source leaves the queue when it is verified (made official).
  Rows sort worst-first (missing before awaiting review), then by party name, and each row links straight to
  that party's Sources and verification manager. The queue shows explicit loading, ready, error, and empty
  states, and lets an administrator filter by status.

  @audience:administrator @usecase:queue-lists-attention @category:happy @quality:functional @severity:high
  Scenario: The queue lists exactly the sources that still need attention
    Given there are sources across parties with mixed statuses
    When an administrator opens the corrections queue
    Then every listed source has a status of missing or awaiting review
    And no official source appears in the queue

  @audience:administrator @usecase:queue-worst-first @category:edge @quality:functional @severity:medium
  Scenario: The queue orders the most urgent gaps first
    Given the queue contains both missing and awaiting-review sources
    Then missing sources are ordered before awaiting-review sources
    And within a status rows are ordered by party name

  @audience:administrator @usecase:queue-route-to-manager @category:happy @quality:functional @severity:medium
  Scenario: Each row links to the party's sources manager
    Given the corrections queue has at least one row
    When an administrator chooses to manage a row's sources
    Then they are taken to that party's Sources and verification manager

  @audience:administrator @usecase:queue-filter @category:edge @quality:functional @severity:low
  Scenario: An administrator filters the queue by status
    Given the corrections queue contains more than one status
    When an administrator filters by a single status
    Then only sources of that status are shown
    And the shown-of-total count updates

  @audience:administrator @usecase:queue-empty @category:boundary @quality:functional @severity:medium
  Scenario: A clear queue shows an explicit empty state
    Given every source across all parties is official
    When an administrator opens the corrections queue
    Then an explicit "queue clear" empty state is shown, not a blank table

  @audience:administrator @usecase:queue-error @category:negative @quality:reliability @severity:medium
  Scenario: A load failure shows an error state with retry
    Given the corrections queue fails to load
    When an administrator opens the corrections queue
    Then an error state is shown with a retry action
    And no party data is implied to be lost
