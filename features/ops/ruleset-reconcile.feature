Feature: Reconcile branch-protection ruleset from CI (ADR-0043)
  Applying the committed branch-protection ruleset (.github/rulesets/main-protection.json) kept failing
  silently: run by a read-only gh identity from a flaky local shell, the ruleset PUT was refused with a 403,
  set -e aborted, and an output redirect hid the error, so the live protection stayed stale with no signal.
  The fix is structural: a CI workflow (.github/workflows/apply-ruleset.yml) runs the hardened, self-verifying
  scripts/apply-ruleset.sh on a clean runner, authenticated by an admin secret — and the script fails closed
  (admin preflight) and proves the result (postflight diff against the committed file, scripts/ruleset-diff.mjs
  with test/ruleset-diff.test.mjs), so a run is green only when the live ruleset provably matches source.

  @audience:maintainer @usecase:ruleset-apply-verified @category:happy @quality:release-safety @severity:high
  Scenario: An admin apply is confirmed against the committed source of truth
    Given an admin identity runs the ruleset apply
    When the committed ruleset is written to the repo
    Then the script re-fetches the live ruleset and asserts it equals the committed file
    And the run succeeds only after that verification passes

  @audience:maintainer @usecase:ruleset-nonadmin-refused @category:adverse @quality:release-safety @severity:high
  Scenario: A non-admin run stops loud before any write
    Given a read-only identity without admin on the repo runs the ruleset apply
    When the preflight checks the authenticated identity's permissions
    Then the script exits non-zero naming who is authenticated and that admin is required
    And the live branch protection is left unchanged

  @audience:maintainer @usecase:ruleset-silent-noop-caught @category:edge @quality:release-safety @severity:high
  Scenario: A write that did not actually change protection fails the run
    Given the ruleset write returns success but the live protection does not match the committed file
    When the postflight compares the live ruleset to the committed source of truth
    Then the mismatch is reported with the specific drift and the run fails loud
    And a silent no-op can never be mistaken for a successful apply

  @audience:maintainer @usecase:ruleset-ci-inert @category:boundary @quality:release-safety @severity:medium
  Scenario: The CI reconcile is inert until the admin secret is configured
    Given the RULESET_ADMIN_TOKEN secret is not set on the repository
    When the apply-ruleset workflow runs
    Then the reconcile job self-skips with a notice instead of failing
    And merging the workflow reds nothing before the credential exists
