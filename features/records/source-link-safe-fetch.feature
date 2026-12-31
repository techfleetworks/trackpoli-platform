Feature: Source link checker — SSRF-safe fetch (TP2-11, NFR2-S3)
  The Phase 2 link checker fetches URLs that administrators typed into Source records to see whether they
  still respond. Because the URL is attacker-controllable (anyone who can get a Source created controls a
  string the server will fetch), the fetch is constrained to the public internet: https only, the host is
  resolved and refused if it maps to a private / loopback / link-local address, redirects are capped and
  each hop re-checked, the request times out, and no cookies or tokens are ever attached. The policy lives
  in one owner (src/lib/safeFetch.ts, ADR-0074) so the checker can never be turned into a proxy into the
  private network. These scenarios pin the refusals and the one allowed path; the pure policy is proven by
  the Vitest matrix in src/lib/safeFetch.test.ts.

  @audience:anonymous @usecase:safe-fetch-blocks-private-address @category:adverse @security @owasp:ssrf @severity:critical
  Scenario: A Source URL that resolves to a private address is refused and never fetched
    Given a Source whose link resolves to a private, loopback, or link-local address
    When the link checker runs over it
    Then the checker refuses the address before connecting
    And no request is made to that address

  @audience:anonymous @usecase:safe-fetch-rechecks-redirect-target @category:adverse @security @owasp:ssrf @severity:critical
  Scenario: A redirect to a private address is refused even when the first host was public
    Given a Source link whose host is public but redirects to a private address
    When the link checker follows the redirect
    Then the redirect target is re-checked before connecting
    And the checker refuses the private redirect target

  @audience:administrator @usecase:safe-fetch-https-only @category:negative @security @owasp:ssrf @severity:high
  Scenario: A non-https link is refused
    Given a Source link whose scheme is not https
    When the link checker runs over it
    Then the checker refuses the scheme and makes no request

  @audience:administrator @usecase:safe-fetch-redirect-budget @category:boundary @security @owasp:ssrf @severity:high
  Scenario: Redirects are followed up to the cap and then refused
    Given a Source link that redirects through public https targets
    When it redirects three times then responds
    Then the checker returns the final response
    But when it would redirect a fourth time
    Then the checker refuses with too many redirects

  @audience:administrator @usecase:safe-fetch-timeout @category:adverse @security @owasp:ssrf @severity:high
  Scenario: A link that never responds is abandoned
    Given a Source link whose host accepts the connection but never responds
    When the configured timeout elapses
    Then the checker abandons the request and reports a timeout

  @audience:administrator @usecase:safe-fetch-no-credentials @category:happy @security @owasp:ssrf @severity:medium
  Scenario: The check sends no cookies and a fixed user agent
    Given a Source link to a public https address
    When the link checker fetches it
    Then the request uses HEAD, omits cookies and credentials, and sends a fixed user agent
    And only the response status is read, never the body
