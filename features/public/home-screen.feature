Feature: Public Home screen (Phase 3)
  Any visitor can open TrackPoli's Home landing screen at /app without signing in (ADR-0036). The Home
  screen reads the published Home projection (fixtures standing in for the Supabase published view): a
  headline-count strip and an Explore list of the top-level areas. Areas whose screen exists link out;
  areas that are not built yet render for fidelity but are inert and announced to assistive technology as
  coming soon, never as dead links. While the figures are fixture-backed the screen shows a plainly
  labelled sample-data notice, so the counts are never mistaken for live data. The screen is
  keyboard-operable with a visible focus and announces state to assistive technology.

  @audience:end-user @usecase:home-landing @category:happy @quality:functional @severity:high
  Scenario: The Home screen lists the headline counts and the areas to explore
    Given a visitor opens the public Home screen
    Then the headline-count strip shows the registered-party count
    And every top-level area is listed in the Explore list

  @audience:end-user @usecase:home-sample-data @category:boundary @quality:functional @severity:high
  Scenario: Fixture-backed figures are labelled as sample data
    Given the Home figures are read from the fixture stand-in
    When a visitor opens the public Home screen
    Then a notice explains the figures are sample data until live data is connected
    And the notice is announced to assistive technology

  @audience:end-user @usecase:home-open-live-area @category:happy @quality:functional @severity:high
  Scenario: Selecting a built area opens its screen
    Given a visitor is on the public Home screen
    When they select the "Parties" area
    Then they are taken to the Party Directory

  @audience:assistive-tech @usecase:home-coming-soon @category:boundary @quality:accessibility @severity:medium
  Scenario: Not-yet-built areas are inert and announced as coming soon
    Given a visitor is on the public Home screen
    Then the "Representatives", "Policies" and "Promises" areas are not links
    And each is announced to assistive technology as coming soon

  @audience:assistive-tech @usecase:home-a11y @category:happy @quality:accessibility @severity:high
  Scenario: The Home screen is keyboard-operable with one page heading and the current nav item
    Given a visitor opens the public Home screen
    Then a "Skip to main content" link is the first focusable element
    And the page has exactly one first-level heading
    And the "Home" item in the primary navigation is marked as the current page
