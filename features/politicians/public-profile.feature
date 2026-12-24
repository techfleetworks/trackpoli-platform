Feature: Public politician profile and directory (Epics 1-3, Phase 3)
  A citizen, unauthenticated, browses the public Representatives directory and opens a politician's profile — a
  single Wikipedia-style page with collapsed-by-default accordion sections (About, Promises, Where they stand,
  Political timeline, Ways to reach them, Sources & how we check). The public surface reads only the PUBLISHED
  projection (ADR-0065): a draft or a verified-but-held record is unreachable, not merely hidden. Every published
  claim shows its source; labels report the source's state, never a judgement that a claim is true. The page is
  built on native <details> accordions and external source links, so it works on a low-bandwidth, zero-JavaScript
  connection and under assistive technology.

  @audience:anonymous @usecase:public-profile-view @category:happy @quality:functional @severity:high
  Scenario: A citizen opens a published politician's profile
    Given a politician record has been published
    When an anonymous visitor opens that politician's profile
    Then they see the name, office and party in the hero
    And each profile section is listed as a heading

  @audience:anonymous @usecase:public-profile-unpublished @category:negative @quality:security @severity:critical
  Scenario: A verified-but-held record is not reachable on the public surface
    Given a politician record is verified but has never been published
    When an anonymous visitor requests that politician's profile by slug
    Then the public reader resolves nothing and the route returns 404

  @audience:anonymous @usecase:public-profile-draft @category:negative @quality:security @severity:critical
  Scenario: A draft record is not reachable on the public surface
    Given a politician record is still a draft
    When an anonymous visitor requests that politician's profile by slug
    Then the public reader resolves nothing and the route returns 404

  @audience:anonymous @usecase:public-profile-sources @category:happy @quality:compliance @severity:high
  Scenario: Every published claim shows its source
    Given a published profile with tracked promises and positions
    When an anonymous visitor expands those sections
    Then every promise and position shows a cited source with its publisher

  @audience:anonymous @usecase:public-profile-safe-link @category:adverse @quality:security @severity:high
  Scenario: A source link opens safely in a new tab
    Given a published claim links to an external source
    When the link is rendered
    Then it carries rel="noopener noreferrer" and announces that it opens in a new tab

  @audience:anonymous @usecase:public-profile-worth-checking @category:edge @quality:compliance @severity:high
  Scenario: A worth-checking item is shown calmly, not as a verdict
    Given a timeline event is an unresolved or alleged matter
    When an anonymous visitor reads the political timeline
    Then the event is marked "Worth checking" with its outcome where known, never as a verdict

  @audience:assistive-tech @usecase:public-profile-accordion @category:happy @quality:accessibility @severity:high
  Scenario: Sections are collapsible with no JavaScript
    Given the profile renders its sections as native disclosures
    When a keyboard or screen-reader user reaches a section header
    Then the section is collapsed by default and toggles with the native control

  @audience:anonymous @usecase:public-directory-search @category:happy @quality:functional @severity:medium
  Scenario: The directory lists published politicians and filters by search
    Given the public Representatives directory
    When an anonymous visitor types a name, office or constituency
    Then only matching published politicians remain, each linking to its profile

  @audience:anonymous @usecase:public-directory-empty @category:empty-overflow @quality:functional @severity:low
  Scenario: The directory shows an empty state when nothing matches
    Given the public Representatives directory
    When a search matches no published politician
    Then an empty-state message invites a different search
