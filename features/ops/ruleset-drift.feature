Feature: Detect branch-protection ruleset drift (ADR-0045, guard 4)
  The committed .github/rulesets/main-protection.json is the source of truth for how `main` is protected.
  Applying it is reliable (ADR-0043), but nothing watched the LIVE protection between applies: an admin
  could disable a required check, add a bypass actor, or lower approvals in the UI, and governance-as-code
  would silently stop matching reality while the no-human pipeline kept shipping against weaker protection.
  Guard 4 is a scheduled, read-only drift detector: the same hardened script in --check mode runs the same
  mutation-tested comparison (scripts/ruleset-diff.mjs via verify_live_matches), never writes, and fails
  the run loud on any drift so a human judges it (legitimate change -> update source; unwanted -> re-apply).

  @audience:maintainer @usecase:ruleset-drift-none @category:happy @quality:release-safety @severity:high
  Scenario: Live protection matching the committed source passes the drift check
    Given the live branch-protection ruleset equals the committed main-protection.json
    When the scheduled drift check runs the script in --check mode
    Then the live ruleset is fetched and compared to the committed source of truth
    And the run reports no drift and succeeds without writing anything

  @audience:maintainer @usecase:ruleset-drift-detected @category:adverse @quality:release-safety @severity:high
  Scenario: Out-of-band weakening of protection is caught and alerts
    Given a required status check was removed from the live ruleset in the GitHub UI
    When the scheduled drift check compares live protection to the committed source
    Then the specific drift is named and the run fails loud
    And the failed scheduled run is the alert for a human to judge the change

  @audience:maintainer @usecase:ruleset-drift-readonly @category:edge @quality:release-safety @severity:high
  Scenario: The drift detector never changes protection
    Given branch protection has drifted from the committed source of truth
    When the detector runs in --check mode
    Then it exits before any ruleset write and leaves the live protection unchanged
    And a human decides whether to re-apply the source or update it to match an intended change

  @audience:maintainer @usecase:ruleset-drift-inert @category:boundary @quality:release-safety @severity:medium
  Scenario: The drift check is inert until the admin secret is configured
    Given the RULESET_ADMIN_TOKEN secret is not set on the repository
    When the ruleset-drift workflow runs on its schedule
    Then the detect-drift job self-skips with a notice instead of failing
    And no drift alert is raised before the read credential exists
