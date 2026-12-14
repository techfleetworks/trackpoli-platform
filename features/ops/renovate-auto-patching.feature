Feature: Renovate auto dependency patching (ADR-0042)
  The pre-merge `check (dependencies)` job blocks a merge on a high/critical advisory in a shipped dependency
  but never fixes one, so on the no-human auto-deploy pipeline (ADR-0039) a known-vulnerable or stale
  dependency walls every merge until a human bumps it by hand. Renovate (a committed renovate.json, driven by
  the Renovate GitHub App) opens the patch PRs and auto-merges the safe classes once the SAME required CI the
  pipeline trusts is green, while holding every major for a human. A tested gate
  (scripts/check-renovate-safety.mjs with test/renovate-safety.test.mjs) keeps the committed config from ever
  drifting into an unsafe shape.

  @audience:maintainer @usecase:renovate-automerges-safe @category:happy @quality:release-safety @severity:high
  Scenario: A patch update auto-merges once required CI is green
    Given the Renovate app has opened a PR for a patch-level dependency update
    When the required status checks on that PR pass
    Then the update auto-merges through GitHub native auto-merge without a human
    And the dependency is kept current with no manual bump

  @audience:maintainer @usecase:renovate-holds-major @category:adverse @quality:release-safety @severity:high
  Scenario: A major update is never auto-merged
    Given the Renovate app has opened a PR for a major-version dependency update
    When the required status checks on that PR pass
    Then the PR is labelled for human review and is not auto-merged
    And a breaking change never reaches production unreviewed

  @audience:maintainer @usecase:renovate-security-fastpath @category:edge @quality:release-safety @severity:high
  Scenario: A security advisory is fast-tracked ahead of the weekly schedule
    Given a high-severity advisory is published for a shipped dependency
    When Renovate raises the vulnerability-fix PR
    Then the fix bypasses the weekly schedule and the maturity delay
    And it auto-merges as soon as CI is green, closing the gap the audit gate only blocks on

  @audience:maintainer @usecase:renovate-config-safety @category:boundary @quality:release-safety @severity:high
  Scenario: The committed config cannot drift into an unsafe shape
    Given the renovate.json safety gate runs in CI
    When a config edit would auto-merge a major, merge without waiting for CI, or disable vulnerability alerts
    Then the gate fails the build with the specific invariant that was broken
    And a config that breaks one of these enforced safety invariants can never merge
