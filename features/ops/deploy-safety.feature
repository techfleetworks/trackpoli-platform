Feature: Production deploy safety — post-deploy smoke test and auto-rollback (ADR-0040)
  Every merge to main auto-deploys to production with no human approval (ADR-0039), so a build that compiles
  green but is broken at runtime would otherwise reach users with only a manual rollback to recover (ADR-0039
  KNOWN GAP 1). The production deploy workflow now smoke-tests the exact deployment it just shipped — the
  public /admin/sign-in route on the immutable deployment URL, asserting HTTP 200 and a stable SSR marker,
  with retries for cold start — and, if that fails, automatically re-promotes the last known-good deployment.
  The rollback is safe because migrations are expand-only (ADR-0009): the previous app meets the new schema
  without error. The failed smoke step still reds the run, so a rolled-back deploy is never silently green.
  The smoke logic and its detection test live in scripts/smoke-production.mjs and test/smoke-production.test.mjs.

  @audience:maintainer @usecase:deploy-smoke-passes @category:happy @quality:release-safety @severity:high
  Scenario: A healthy production deploy passes its smoke test and stays live
    Given a merge to main has deployed a new production build to Vercel
    When the deployment's public sign-in route is requested on its immutable URL
    Then it returns HTTP 200 with the expected page marker within the retry window
    And the deployment is kept and no rollback is triggered

  @audience:maintainer @usecase:deploy-smoke-auto-rollback @category:adverse @quality:release-safety @severity:high
  Scenario: A production deploy that fails its smoke test is automatically rolled back
    Given a merge to main has deployed a new production build to Vercel
    When the public sign-in route does not return HTTP 200 with the marker after the retries
    Then the workflow re-promotes the previous known-good Vercel deployment
    And the run is left red so the failure is loud, never silently green
    And the expand-only migration already applied stays in place, which the previous app tolerates

  @audience:maintainer @usecase:deploy-rollback-scoped @category:edge @quality:release-safety @severity:medium
  Scenario: A failure before the Vercel deploy does not trigger a rollback
    Given the production workflow fails at the migration or build step
    When no new deployment was promoted to Vercel
    Then the smoke step is skipped rather than failed
    And the rollback step is skipped too, so an unrelated prior deployment is not rolled back
