Feature: URL-safety primitives (shared, @/lib/urlSafety)
  TrackPoli validates user-supplied URLs and handles the same way everywhere: a source URL on a promise,
  position, or timeline event must be a real http(s) link, and a channel handle may be a bare handle or a
  contact scheme but never an executable one. That logic lives in ONE module (ADR-0060) so the strongest shape
  — scheme-checking after URL normalization, which closes the "java<TAB>script:" obfuscation bypass — applies
  to every caller and cannot drift apart. The examples are fictional.

  @audience:administrator @usecase:url-safety-http-allowlist @category:happy @quality:security @severity:high @security
  Scenario: An absolute http(s) URL is accepted as a source link
    Given a source URL field backed by the shared http(s) check
    When an administrator enters "https://assembly.example.test/hansard/2026-03"
    Then the URL is accepted

  @audience:administrator @usecase:url-safety-reject-non-http @category:negative @quality:security @severity:high @security
  Scenario: A non-http(s) scheme is rejected by allowlist, with no blocklist needed
    Given a source URL field backed by the shared http(s) check
    When an administrator enters a non-http(s) value such as "ftp://files.example.test" or "tel:+2348000000000"
    Then the value is rejected, because only http(s) is on the allowlist

  @audience:anonymous @usecase:url-safety-obfuscated-scheme @category:adverse @quality:security @severity:high @security
  Scenario: A dangerous scheme hidden with a tab, newline or control character is still rejected
    Given a URL field backed by the shared url-safety parser
    When an attacker enters a value like "java<TAB>script:alert(1)" that a browser normalizes to "javascript:"
    Then the value is rejected, because the scheme is tested after URL normalization, not by a raw-string match
    And "data:" and "vbscript:" payloads obfuscated the same way are rejected too

  @audience:administrator @usecase:url-safety-contact-handle @category:edge @quality:functional @severity:medium
  Scenario: A non-authority contact scheme is told apart from an authority URL
    Given a channel handle field backed by the shared parser
    When an administrator enters a contact string such as "WhatsApp: 0800 123 456" or "tel:+2348000000000"
    Then it is accepted, because it parses with no host and carries no dangerous scheme
    But a value that parses as an authority URL, such as "ftp://files.example.test", must be http(s) or it is rejected

  @audience:developer @usecase:url-safety-single-owner @category:boundary @quality:functional @severity:medium
  Scenario: A service may not re-implement URL parsing or a scheme check
    Given a service or domain file needs to validate a URL
    Then it imports isHttpUrl, parseUrl, isHttpProtocol or DANGEROUS_SCHEMES from "@/lib/urlSafety"
    And an inline "new URL(" or a local isHttpUrl/parseUrl is blocked by the architecture gate
