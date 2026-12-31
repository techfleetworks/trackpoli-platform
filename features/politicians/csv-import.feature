Feature: CSV import pipeline (Epic 6, §4.10)
  An administrator imports politician records from a CSV on the Import screen. The pipeline runs Upload →
  Validate & preview → De-duplicate → Commit: every row is classified New, Update or Flag; flagged rows are
  held back; committed rows land as DRAFTS and nothing is ever auto-published. The CSV is untrusted input, so
  the pipeline parses it safely, caps the row count, flags cells that look like spreadsheet formulas, requires a
  real http(s) source, and never guesses a pronoun from a name. The data write path is Phase 2 (ADR-0061): the
  pipeline validates and previews for real and says plainly that nothing is saved yet, rather than fake an
  import. The example rows are fictional.

  @audience:administrator @usecase:csv-import-new @category:happy @quality:functional @severity:high
  Scenario: A clean row that matches nothing is imported as a New draft
    Given an administrator uploads a CSV with a complete row and a valid source for a politician not already on file
    Then the row is labelled "New"
    And committing it prepares a draft and reports that nothing is published

  @audience:administrator @usecase:csv-import-update @category:happy @quality:functional @severity:high
  Scenario: A clean row that strongly matches an existing record is labelled Update
    Given an administrator uploads a CSV row whose name, office and constituency strongly match an existing record
    Then the row is labelled "Update"
    And it records which existing record it would update

  @audience:administrator @usecase:csv-import-flag-no-source @category:negative @quality:security @severity:high @security
  Scenario: A row with no primary source is flagged and held back
    Given an administrator uploads a CSV row with every field except a primary source
    When they try to commit
    Then the row is labelled "Flag" with the reason that the primary source is missing
    And it is held back and not imported

  @audience:administrator @usecase:csv-import-flag-bad-source @category:negative @quality:security @severity:high @security
  Scenario: A row whose source is not an http(s) URL is flagged
    Given an administrator uploads a CSV row whose primary source is "javascript:alert(1)"
    Then the row is labelled "Flag" because the source is not a valid http:// or https:// URL

  @audience:anonymous @usecase:csv-import-formula-injection @category:adverse @quality:security @severity:high @security
  Scenario: A cell that looks like a spreadsheet formula is flagged (CSV injection)
    Given a CSV cell begins with a formula character such as "=", "+", "-" or "@"
    When an administrator uploads the file
    Then that row is flagged for review so the value is never committed and later re-exported as a live formula

  @audience:administrator @usecase:csv-import-flag-possible-duplicate @category:adverse @quality:functional @severity:medium
  Scenario: An ambiguous possible duplicate is flagged for a human, but a strong match is not
    Given an administrator uploads a row whose name is only similar to an existing record
    Then the row is labelled "Flag" because it is a possible duplicate that needs review

  @audience:administrator @usecase:csv-import-flag-within-file-duplicate @category:adverse @quality:functional @severity:medium
  Scenario: Two rows describing the same person in one file are flagged
    Given an administrator uploads a file with two rows that share a name, office and constituency
    Then both rows are flagged because another row in the file describes the same person

  @audience:administrator @usecase:csv-import-pronoun-not-inferred @category:edge @quality:functional @severity:high
  Scenario: A pronoun is never guessed from the name
    Given an administrator uploads a row with a blank pronoun
    Then the record defaults to they/them rather than a pronoun guessed from the name
    But a row with an unrecognised pronoun value is flagged for correction

  @audience:administrator @usecase:csv-import-too-many-rows @category:empty-overflow @quality:reliability @severity:medium
  Scenario: A file over the row limit is rejected whole, not processed partway
    Given an administrator uploads a CSV with more rows than the import row limit
    Then the whole file is rejected with a clear message to split it, and no rows are previewed

  @audience:administrator @usecase:csv-import-missing-column @category:error @quality:functional @severity:medium
  Scenario: A file missing a required column fails with a clear message
    Given an administrator uploads a CSV whose header has no constituency or state column
    Then the import reports the missing required column and previews no rows

  @audience:administrator @usecase:csv-import-not-saved-yet @category:happy @quality:functional @severity:high
  Scenario: Committing says plainly that nothing is saved yet
    Given an administrator has a preview with at least one importable row
    When they commit
    Then the screen confirms the batch is validated and ready but states that nothing is saved yet

  @audience:assistive-tech @usecase:csv-import-a11y @category:edge @quality:accessibility @severity:high
  Scenario: The screen is operable and understandable with assistive technology
    Given an administrator opens the Import screen
    Then the file input has a visible associated label and a described hint
    And the preview is a real table with a caption and column headers
    And each row's action is conveyed as text (New / Update / Flag), not by colour alone
