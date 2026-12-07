Feature: Migration shadow-apply before the production push (ADR-0041)
  A merge to main auto-applies the pending migrations to production with no human approval (ADR-0039), and the
  pre-merge safety gate is a regex linter, not a parser — it cannot prove a migration executes (ADR-0039 KNOWN
  GAP 2). Before the real push, the deploy workflow boots a REAL local Supabase stack (which provides the
  managed auth/extensions/storage schemas the migrations depend on) and applies EVERY migration to it with
  `supabase db reset`. A migration that fails to execute fails the deploy before production is touched. It
  shadows against a real Supabase stack, not a bare Postgres (which cannot load a Supabase schema) and not a
  throwaway branch DB (ADR-0015: production only, no staging). The parse-and-assert logic lives in
  scripts/shadow-apply.mjs with test/shadow-apply.test.mjs. The applied-check reads the CLI's stable
  `--output-format json` automation contract, not the human-facing table the CLI reshapes between releases
  (ADR-0047), and the Supabase CLI is pinned repo-wide so its output cannot drift silently.

  @audience:maintainer @usecase:shadow-apply-stable-contract @category:happy @quality:release-safety @severity:high
  Scenario: The applied-check reads the CLI's stable JSON contract, not the rendered table
    Given the stack has applied every migration
    When the applied migrations are read from `supabase migration list --output-format json`
    Then every on-disk migration is matched to an applied version from the JSON contract
    And a cosmetic change to the human-facing migration-list table does not affect the verification

  @audience:maintainer @usecase:shadow-apply-passes @category:happy @quality:release-safety @severity:high
  Scenario: Migrations that execute cleanly on the real stack proceed to the real push
    Given a merge to main has pending migrations to deploy
    And a real local Supabase stack is booted with the managed auth and extensions schemas present
    When every migration is applied to the stack with a reset
    Then every migration executes and is verified as applied
    And the deploy proceeds to apply the migrations to production

  @audience:maintainer @usecase:shadow-apply-blocks-broken @category:adverse @quality:release-safety @severity:high
  Scenario: A migration that fails to execute fails before production is touched
    Given a merge to main has a pending migration that errors when it runs
    When the migrations are applied to the real local Supabase stack
    Then the reset exits non-zero and the deploy stops before the real production push
    And production is never left half-migrated by a migration that cannot execute

  @audience:maintainer @usecase:shadow-apply-detects-noop @category:edge @quality:release-safety @severity:medium
  Scenario: A migration-list format drift is caught instead of passing vacuously
    Given the stack has applied every migration
    When the migration-list output format has drifted so no migration row is parsed
    Then the assert step fails because it parsed zero migrations while migration files exist on disk
    And the deploy is blocked rather than passing with no migration verified

  @audience:maintainer @usecase:shadow-apply-no-prod-data @category:boundary @security @severity:high
  Scenario: The shadow stack is a fresh local Supabase, never a production clone
    Given the shadow-apply runs in CI
    When it boots the shadow stack
    Then it starts a fresh local Supabase and seeds only from the repository seed
    And it never connects to or dumps production, so no production personal data enters CI
