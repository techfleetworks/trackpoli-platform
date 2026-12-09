Feature: Public Home screen (Phase 3)
  The public, unauthenticated Home screen (reached at /app) is the consumer landing surface. It presents
  the top-level areas a visitor can explore, each with a plain-language description, and a headline count of
  registered parties read through the published projection (fixtures standing in for the Supabase published
  view, so the figures are labelled "Sample data"). Only areas whose screen exists are actionable; the rest
  render for fidelity but are inert and announced as coming soon, never dead links. The one component serves
  both form factors — a single-column mobile frame with a bottom nav, and a desktop layout with a horizontal
  nav and a two-up grid — keeping exactly one first-level heading, a visible keyboard focus, and the current
  page marked for assistive technology (ADR-0036, ADR-0052).

  @audience:end-user @usecase:home-explore @category:happy @quality:functional @severity:high
  Scenario: The Home screen lists every top-level area to explore
    Given a visitor opens the public Home screen
    Then each top-level area is listed with its name and a plain-language description
    And the Parties area links to the public Party Directory

  @audience:end-user @usecase:home-headline-count @category:happy @quality:functional @severity:medium
  Scenario: The Home screen shows the headline count of registered parties
    Given a visitor opens the public Home screen
    Then the number of registered parties is shown as a headline count

  @audience:end-user @usecase:home-sample-data @category:happy @quality:compliance @severity:high
  Scenario: Placeholder figures are plainly labelled as sample data
    Given the headline figures are fixture-backed rather than live
    When a visitor opens the public Home screen
    Then a "Sample data" notice explains the figures are placeholders
    And the notice is announced to assistive technology

  @audience:end-user @usecase:home-coming-soon @category:negative @quality:functional @severity:medium
  Scenario: Areas without a screen yet are inert and never dead links
    Given a visitor is on the public Home screen
    Then the areas with no screen yet are shown but not actionable
    And each is announced as coming soon rather than linking to a missing page

  @audience:assistive-tech @usecase:home-accessible @category:happy @quality:accessibility @severity:high
  Scenario: The Home screen is operable and announced on mobile and desktop
    Given an assistive-technology user opens the public Home screen
    Then there is exactly one first-level heading
    And the primary navigation marks the current page with aria-current
    And every interactive area shows a visible keyboard focus
