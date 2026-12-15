Feature: Channels editor (Epic 6, §4.8)
  An administrator manages a politician's official channels on the detail page's Identity & career tab: a full
  CRUD list where each channel has a kind (website, X, Facebook, other), a handle or URL, and an admin-asserted
  "verified" flag, PLUS a record-level "How we verify" note. Unlike the claim editors, a channel has no dated
  source — its trust signal is the verified flag and the how-we-verify disclosure. The editor enforces the §4.8
  publish rules in the service: a channel needs a handle/URL, and an UNVERIFIED channel is held back — an
  unconfirmed page is never shown as official. A website must be a valid http(s) URL; a social handle may be a
  bare handle, but an unsafe scheme (javascript:, data:, ftp:) is rejected. Saving re-enters the record into
  review (verify, then publish, are separate human steps) — that data write path is Phase 2 (ADR-0059); until
  it lands the editor validates for real and says plainly the changes are not yet saved, rather than fake a
  success. The example channels are fictional.

  @audience:administrator @usecase:channels-editor-open @category:happy @quality:functional @severity:high
  Scenario: The editor starts empty, with an add control and the how-we-verify block
    Given an administrator opens a politician's Channels editor
    Then it shows that there are no channels yet
    And it shows the record-level "How we verify" note field

  @audience:administrator @usecase:channels-editor-crud @category:happy @quality:functional @severity:high
  Scenario: A channel can be added and removed
    Given an administrator has added a channel
    When they remove it
    Then the editor shows there are no channels again

  @audience:administrator @usecase:channels-editor-verified-gate @category:boundary @quality:functional @severity:high
  Scenario: A channel is blocked from publishing until it has a handle and is verified
    Given an administrator has added a new, empty channel
    Then the editor lists why it is not ready to publish, including the missing handle and that it is unverified
    When they add the handle or URL and mark it verified
    Then the editor reports the channel is ready to publish

  @audience:administrator @usecase:channels-editor-unverified-held @category:edge @quality:functional @severity:high
  Scenario: An unverified channel is held back, never shown as official
    Given an administrator has a channel with a handle but has not marked it verified
    Then the editor reports it is not ready to publish because it is unverified

  @audience:administrator @usecase:channels-editor-how-we-verify @category:edge @quality:functional @severity:medium
  Scenario: The editor nudges for a how-we-verify note once there is a channel
    Given an administrator has added a channel but written no how-we-verify note
    Then the editor nudges them to add a how-we-verify note
    When they write the note
    Then the nudge goes away

  @audience:administrator @usecase:channels-editor-required @category:negative @quality:functional @severity:high
  Scenario: Saving is blocked when a channel has no handle
    Given an administrator has added a channel with no handle or URL
    When they save
    Then the handle field explains it is required
    And the changes are not accepted

  @audience:administrator @usecase:channels-editor-honest @category:boundary @quality:functional @severity:high
  Scenario: A valid save reports the changes are not yet saved, rather than faking a success
    Given an administrator makes a valid channels edit and saves
    Then the editor reports the changes are validated but not yet saved
    And it explains that saving re-enters the record into review via the data write path

  @audience:administrator @usecase:channels-editor-website-url @category:negative @quality:functional @severity:high
  Scenario: A website kind must be a full http(s) URL
    Given an administrator enters a website channel that is a bare handle, not a full URL
    When they save
    Then the handle field explains a valid http(s) URL is required

  @audience:administrator @usecase:channels-editor-url-safety @category:negative @quality:security @severity:high @security
  Scenario: A channel handle is constrained against unsafe schemes
    Given an administrator enters a channel handle using an unsafe scheme such as "javascript:" or "data:"
    When they save
    Then the handle is rejected and only safe http(s) URLs or plain handles are accepted

  @audience:attacker @usecase:channels-editor-url-obfuscation @category:adversarial @quality:security @severity:high @security
  Scenario: An unsafe scheme obfuscated with a tab, newline or control character is still rejected
    Given an attacker enters a handle like "java<TAB>script:alert(1)" that a browser would normalize to "javascript:"
    When they save
    Then the handle is rejected, because the scheme is tested after URL normalization, not by a raw-string match
    And a genuine handle that merely contains a colon, such as "WhatsApp: 0800 123", is still accepted

  @audience:assistive-tech @usecase:channels-editor-a11y @category:edge @quality:accessibility @severity:high
  Scenario: Every field and control has a visible, associated label and errors are text
    Given an administrator opens the Channels editor
    Then each input, select and toggle has a visible label associated with it
    And a submit error is conveyed as text linked to its field, not by colour alone
