Feature: AI-assisted draft population (Epic 6, §4.11)
  An administrator can have AI fill a record's descriptive fields from the AI-populate dialog (Figma P24/PD16).
  AI population is governed, not magic: the values are DRAFTS only, each AI-populated field carries a visible
  SOURCE (the ✦ AI-populated badge, 6.4.2), and nothing AI-populated is ever auto-published. AI may populate
  only the descriptive fields (office, constituency, state, LGA, short bio); it NEVER fills the pronoun (set
  from the subject's own usage, never inferred) or the record's identity. The model call and the data write are
  Phase 2 (ADR-0062): the dialog validates the request and says plainly that nothing was generated or saved,
  rather than invent a value (§5).

  @audience:administrator @usecase:ai-populate-request @category:happy @quality:functional @severity:high
  Scenario: Requesting population of a descriptive field is a draft-only, honest deferral
    Given an administrator opens the AI-populate dialog for a record
    When they choose the short bio and request population
    Then the dialog reports that nothing was generated or saved
    And it states that AI-populated values would be drafts that are never published directly

  @audience:administrator @usecase:ai-populate-provenance @category:happy @quality:functional @severity:high
  Scenario: An already AI-populated field shows its source
    Given a record whose short bio was AI-populated from a named source
    When an administrator opens the AI-populate dialog
    Then the short bio shows the "✦ AI-populated" badge with that source

  @audience:administrator @usecase:ai-populate-pronoun @category:negative @quality:security @severity:high
  Scenario: The pronoun is never offered for AI population
    Given an administrator opens the AI-populate dialog for a record
    Then the pronoun is not among the fields AI can populate
    And the dialog explains the pronoun is set from the subject's own usage, never inferred

  @audience:administrator @usecase:ai-populate-identity @category:negative @quality:security @severity:high
  Scenario: The record's identity is never offered for AI population
    Given an administrator opens the AI-populate dialog for a record
    Then the full name is not among the fields AI can populate
    And the dialog explains the identity is asserted by an administrator, not generated

  @audience:administrator @usecase:ai-populate-no-source @category:error @quality:functional @severity:high
  Scenario: A proposed value with no source is not applied
    Given an AI proposal for the short bio that carries no source
    When the proposals are merged into the draft
    Then the short bio is not populated
    And the proposal is skipped because an AI-populated field must cite its source

  @audience:administrator @usecase:ai-populate-no-blank @category:boundary @quality:functional @severity:medium
  Scenario: A proposed empty value is never stored
    Given an AI proposal for the short bio whose value is blank
    When the proposals are merged into the draft
    Then the short bio is not populated
    And the proposal is skipped because a blank is never stored

  @audience:administrator @usecase:ai-populate-empty @category:empty-overflow @quality:functional @severity:low
  Scenario: Requesting population with no field chosen asks for a selection
    Given an administrator opens the AI-populate dialog for a record
    When they request population without choosing a field
    Then the dialog asks them to choose at least one field

  @audience:administrator @usecase:ai-populate-draft @category:adverse @quality:compliance @severity:high
  Scenario: AI population never publishes a record
    Given AI proposals for a record's descriptive fields
    When the proposals are merged into the draft
    Then the result sets no status and no published flag
    And the record stays a draft awaiting a human check
