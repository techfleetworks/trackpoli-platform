Feature: Resilient CI Supabase start (ADR-0046)
  Every CI job that boots a real local Supabase stack (full-stack e2e, the pgTAP and edge-runtime
  database suites, and the production deploy's shadow-apply migration gate) used a bare
  `supabase start`. That command intermittently fails on shared runners with "failed to bind host
  port 54322: address already in use" — the CLI leaves a half-started container holding a fixed port
  after an internal retry, then the real bind fails and it rolls the stack back. The job dies on a
  flake unrelated to the change. One resilient launcher (scripts/ci-supabase-start.sh) heals it:
  start from a clean slate, retry a transient failure a bounded number of times, and fail loud on a
  persistent one. Every CI Supabase boot routes through it, so the heal cannot drift between jobs.

  @audience:maintainer @usecase:ci-supabase-start-clean @category:happy @quality:release-safety @severity:high
  Scenario: A healthy start brings the stack up from a clean slate
    Given no leftover Supabase containers are holding a fixed port
    When a CI job boots Supabase through the resilient launcher
    Then the launcher tears down any prior stack and then starts Supabase once
    And the job proceeds with a running stack

  @audience:maintainer @usecase:ci-supabase-start-heals @category:adverse @quality:release-safety @severity:high
  Scenario: A transient port-bind failure self-heals instead of failing the job
    Given the first `supabase start` fails with a transient "address already in use" bind error
    When the resilient launcher runs
    Then it tears the stack down, retries from a clean slate, and the start succeeds
    And the job does not fail on the transient flake

  @audience:maintainer @usecase:ci-supabase-start-bounded @category:boundary @quality:release-safety @severity:high
  Scenario: A persistent start failure is bounded and fails loud
    Given `supabase start` fails on every attempt
    When the resilient launcher runs with a bounded number of attempts
    Then it retries only up to that bound and never loops forever
    And it exits non-zero with a message that this is not a transient flake

  @audience:maintainer @usecase:ci-supabase-start-one-owner @category:edge @quality:release-safety @severity:medium
  Scenario: Every CI Supabase boot routes through the one launcher
    Given a workflow job needs a local Supabase stack
    When the workflow starts Supabase
    Then it calls the shared launcher rather than a bare `supabase start`
    And no CI job can reintroduce the un-healed start without failing the contract test
