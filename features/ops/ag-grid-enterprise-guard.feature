Feature: AG Grid Enterprise is blocked at the gate (TP2-02, Q-C-05, ADR-0075)
  TrackPoli uses AG Grid Community only — Enterprise is a paid, licence-keyed product that must never ship
  in a free public-good platform. Adopting Enterprise is a one-way door: one `npm i ag-grid-enterprise` for
  a convenient feature compiles and the licensing obligation is then load-bearing. So the decision is not
  left to code review; a blocking rule in the committed architecture gate (arch-gate.config.json) refuses
  any Enterprise import, and a discriminating + mutation test (test/ag-grid-enterprise-guard.test.mjs)
  proves the rule actually detects and is the sole thing that catches it. The maintainer relies on CI, not
  vigilance, to hold Q-C-05.

  @audience:maintainer @usecase:ag-grid-community-allowed @category:happy @quality:release-safety @severity:medium
  Scenario: AG Grid Community imports pass the gate
    Given a source file imports only from ag-grid-community and ag-grid-react
    When the architecture gate runs
    Then the gate reports no violation for that file

  @audience:maintainer @usecase:ag-grid-enterprise-import-blocked @category:adverse @quality:release-safety @severity:high
  Scenario: An AG Grid Enterprise import fails the gate loud
    Given a source file imports ag-grid-enterprise or an @ag-grid-enterprise scoped module
    When the architecture gate runs
    Then the gate fails and names the AG Grid Enterprise rule
    And the forbidden import cannot reach a merge

  @audience:maintainer @usecase:ag-grid-license-key-blocked @category:edge @quality:release-safety @severity:high
  Scenario: Activating an Enterprise licence key fails the gate
    Given a source file calls LicenseManager.setLicenseKey
    When the architecture gate runs
    Then the gate fails and names the AG Grid Enterprise rule

  @audience:maintainer @usecase:ag-grid-guard-is-load-bearing @category:edge @quality:release-safety @severity:high
  Scenario: The guard is the sole detector of an Enterprise import
    Given the AG Grid Enterprise rule is removed from the gate configuration
    When the architecture gate runs over a file that imports ag-grid-enterprise
    Then nothing else flags the Enterprise import
    And this proves the guard rule is load-bearing, not redundant
