# BDD coverage index

Generated from the feature files by `bdd-index-generate.mjs` - do not edit by hand.

| Feature | Scenario | Domain | Audience | Use case | Category | Quality | Severity | Status |
|---|---|---|---|---|---|---|---|---|
| admins/invite-admins.feature | A failed profile insert rolls back the created auth user | admins | maintainer | invite-rollback | adverse | reliability | high | covered |
| admins/invite-admins.feature | A manager invites an administrator who accepts, sets a password and enrols two-factor | admins | administrator | E2E-03 | happy | security | critical | covered |
| admins/invite-admins.feature | An expired or already-used invite link creates no session | admins | administrator | E2E-04 | adverse | security | high | covered |
| admins/invite-admins.feature | An invited session is funnelled to accept-invite and its data stays blocked | admins | administrator | invite-gate | permission | security | high | covered |
| admins/invite-admins.feature | Inviting an email already in use is rejected | admins | administrator-manager | invite-duplicate-email | adverse | security | medium | covered |
| admins/invite-admins.feature | Only an Administrator Manager can invite, resend or revoke | admins | administrator | invite-manager-only | permission | security | high | covered |
| admins/invite-admins.feature | Resending an invitation is throttled per invited administrator | admins | administrator-manager | resend-rate-limited | boundary | security | medium | covered |
| admins/invite-admins.feature | Revoking a pending invitation deletes the account and kills the link | admins | administrator-manager | invite-revoked | happy | functional | medium | covered |
| admins/invite-admins.feature | Submitting the activation twice activates the account exactly once | admins | administrator | activate-idempotent | edge | reliability | medium | covered |
| admins/manage-admins.feature | A failed profile write restores the auth email so the two stores never diverge | admins | maintainer | change-email-rollback | adverse | reliability | high | covered |
| admins/manage-admins.feature | A management function without a verified two-factor session is refused | admins | administrator-manager | manage-requires-aal2 | permission | security | high | covered |
| admins/manage-admins.feature | Best-effort side-effects are reported, never silently swallowed, and never widen access | admins | maintainer | manage-defence-in-depth | edge | reliability | medium | covered |
| admins/manage-admins.feature | Changing an email ends sessions, unlinks Google and keeps two-factor | admins | administrator-manager | change-email | happy | security | high | covered |
| admins/manage-admins.feature | Changing to an address already in use, or to your own account, is rejected | admins | administrator-manager | change-email-duplicate | adverse | security | medium | covered |
| admins/manage-admins.feature | Deactivating a signed-in administrator ends their access at once | admins | administrator-manager | E2E-09 | happy | security | critical | covered |
| admins/manage-admins.feature | Demoting the last active manager is blocked by the database guard | admins | administrator-manager | change-role-last-manager | adverse | security | high | covered |
| admins/manage-admins.feature | Only a deactivated administrator can be reactivated | admins | administrator-manager | reactivate | happy | functional | medium | covered |
| admins/manage-admins.feature | Only an Administrator Manager can run the management functions | admins | administrator-manager | manage-manager-only | permission | security | high | covered |
| admins/manage-admins.feature | Recreating a lost-authenticator account keeps the audit trail and issues a new invite | admins | administrator-manager | E2E-17 | happy | functional | high | covered |
| admins/manage-admins.feature | Recreating your own account or the last manager is refused | admins | administrator-manager | recreate-guard | permission | security | high | covered |
| admins/manage-admins.feature | The account_deleted snapshot carries the identity, and the operational log never does | admins | administrator-manager | recreate-audit | edge | security | high | covered |
| admins/manage-admins.feature | The last Administrator Manager cannot remove their own access | admins | administrator-manager | E2E-10 | permission | security | critical | covered |
| auth/password-recovery.feature | A Google-only account gets the same screen and no recovery email | auth | administrator | google-only-no-password | negative | security | medium | covered |
| auth/password-recovery.feature | A reset request reveals nothing about whether an account exists | auth | anonymous | account-enumeration | negative | security | critical | covered |
| auth/password-recovery.feature | A reused or expired reset link is refused and creates no session | auth | administrator | reset-link-single-use | adverse | security | high | covered |
| auth/password-recovery.feature | Completing a reset ends all sessions and clears the lockout counter | auth | administrator | reset-completion | happy | security | high | covered |
| auth/password-recovery.feature | Every reset request requires a valid bot-check token | auth | anonymous | bot-check | adverse | security | high | covered |
| auth/password-recovery.feature | Password recovery is reachable without a two-factor session | auth | administrator | recovery-reachable-signed-out | boundary | security | high | covered |
| auth/password-recovery.feature | Repeated reset requests never lock the targeted account | auth | anonymous | no-lockout-on-request | adverse | security | medium | covered |
| auth/password-recovery.feature | The generic reset notice is announced within the named reset form | auth | assistive-tech | named-notice-region | negative | security | high | covered |
| auth/password-recovery.feature | The one-time token is exchanged only on an explicit continue, not on a page fetch | auth | anonymous | scanner-safe-link | adverse | security | high | covered |
| auth/password-recovery.feature | The reset-request endpoint rejects a non-server caller | auth | anonymous | internal-only-endpoint | permission | security | high | covered |
| auth/role-based-access.feature | A deactivated administrator is shown the account-deactivated screen and their session is ended | auth | administrator | deactivated-account | adverse | security | high | covered |
| auth/role-based-access.feature | A guard redirect for a visitor without a session resolves to a single-basePath sign-in URL | auth | anonymous | guard-redirect-basepath | permission | functional | critical | covered |
| auth/role-based-access.feature | A missing route shows the not-found screen inside the shell | auth | administrator | not-found | negative | security | low | covered |
| auth/role-based-access.feature | A session whose role cannot be confirmed is treated as not a manager | auth | administrator | unreadable-role-fail-closed | adverse | security | high | covered |
| auth/role-based-access.feature | A signed-in administrator is bounced off the public-only sign-in screen | auth | anonymous | public-only | happy | security | medium | covered |
| auth/role-based-access.feature | An Administrator is denied a manager route in the page and the API | auth | administrator | E2E-08 | permission | security | critical | covered |
| auth/role-based-access.feature | An Administrator manager may open the manager route and read the manager data | auth | administrator-manager | manager-allowed | happy | security | high | covered |
| auth/role-based-access.feature | The forbidden screen offers a working "Request access" recovery action | auth | administrator | forbidden-request-access | happy | functional | low | covered |
| auth/role-based-access.feature | The manager navigation is hidden for an Administrator but never relied on for security | auth | administrator | manager-nav-hidden | permission | security | medium | covered |
| auth/role-based-access.feature | The manager navigation is shown to an Administrator manager | auth | administrator-manager | manager-nav-shown | happy | security | low | covered |
| auth/safe-sessions.feature | A deleted activity cookie leaves the idle cap fail-open, never a lockout | auth | administrator | idle-cap-fail-open | adverse | security | medium | covered |
| auth/safe-sessions.feature | A normal sign-out does not revoke the administrator's other devices | auth | administrator | local-sign-out-scope | negative | security | medium | covered |
| auth/safe-sessions.feature | A tampered last-activity cookie is never accepted to extend a session | auth | administrator | forged-activity-cookie | adverse | security | high | covered |
| auth/safe-sessions.feature | An expired session calling an API is sent to the session-expired screen | auth | anonymous | expired-api-401 | adverse | security | medium | covered |
| auth/safe-sessions.feature | An idle session warns, then lands on the session-expired screen keeping the return path | auth | administrator | E2E-06 | happy | security | high | covered |
| auth/safe-sessions.feature | An over-idle session is rejected server-side, not just in the browser | auth | administrator | middleware-enforced | adverse | security | high | covered |
| auth/safe-sessions.feature | Choosing Stay signed in extends the session | auth | administrator | stay-signed-in | happy | security | medium | covered |
| auth/safe-sessions.feature | Deleting the activity cookie no longer bypasses the four-hour absolute cap | auth | administrator | absolute-cap-cookie-delete | adverse | security | high | covered |
| auth/safe-sessions.feature | Signing out in one tab signs out the other within five seconds | auth | administrator | E2E-07 | happy | security | high | covered |
| auth/safe-sessions.feature | Signing out other sessions leaves this session signed in | auth | administrator | sign-out-others | happy | security | high | covered |
| auth/safe-sessions.feature | The session ends at the 4-hour absolute limit even while active | auth | administrator | absolute-limit | adverse | security | high | covered |
| auth/security-alert-emails.feature | A security notice never carries a sign-in link or a secret | auth | administrator | notice-no-links-or-secrets | adverse | security | high | covered |
| auth/security-alert-emails.feature | A skipped or failed send logs one operational event and never undoes the change | auth | maintainer | notice-failed-send-reported | edge | reliability | medium | covered |
| auth/security-alert-emails.feature | A slow or failing notice never blocks or reverses the user's change | auth | administrator | notice-best-effort-nonblocking | edge | reliability | low | covered |
| auth/security-alert-emails.feature | Each account-security change sends one out-of-band notice to the right address | auth | administrator | E2E-18 | happy | security | high | covered |
| auth/security-alert-emails.feature | Only the TrackPoli server can trigger the password or two-factor notice | auth | administrator-manager | notice-internal-only | permission | security | high | covered |
| auth/sign-in-protection.feature | A fifth wrong attempt pauses the account | auth | anonymous | repeated-failures | adverse | security | critical | covered |
| auth/sign-in-protection.feature | A successful sign-in clears the failure counter | auth | administrator-manager | success-clears-failures | happy | functional | medium | covered |
| auth/sign-in-protection.feature | An unknown email and a wrong password are indistinguishable | auth | anonymous | account-enumeration | negative | security | critical | covered |
| auth/sign-in-protection.feature | Every attempt requires a valid bot-check token | auth | anonymous | bot-check | adverse | security | high | covered |
| auth/sign-in-protection.feature | The generic sign-in failure is announced within the named sign-in form | auth | assistive-tech | named-error-region | negative | security | high | covered |
| auth/sign-in-protection.feature | The pre-authentication endpoints reject a non-server caller | auth | anonymous | internal-only-endpoint | permission | security | high | covered |
| auth/two-factor.feature | A code is required at every sign-in once enrolled | auth | administrator | signin-step-up | happy | security | high | covered |
| auth/two-factor.feature | A hijacked open session cannot replace the device without re-authentication | auth | administrator | replacement-requires-reauth | adverse | security | high | covered |
| auth/two-factor.feature | A lost authenticator is not self-service and must be a manager recreate | auth | administrator | lost-device-no-self-service | negative | security | medium | covered |
| auth/two-factor.feature | A signed-in administrator with no factor is forced to enrol before any data route | auth | administrator | forced-enrolment | happy | security | high | covered |
| auth/two-factor.feature | A wrong code at the verify step is refused and the session stays aal1 | auth | administrator | verify-wrong-code | negative | security | medium | covered |
| auth/two-factor.feature | Enrol at first sign-in, then replace the device, and the next sign-in needs a code | auth | administrator | E2E-11 | happy | security | high | covered |
| auth/two-factor.feature | Forced enrolment applies to Google sign-ins too | auth | administrator | forced-enrolment-google | permission | security | high | covered |
| auth/two-factor.feature | Forced two-factor enrolment is enforced on the dashboard landing page | auth | administrator | enrol-enforced-on-root | boundary | security | high | covered |
| auth/two-factor.feature | No data is reachable until the second factor is satisfied | auth | administrator | aal2-data-gate | permission | security | critical | covered |
| auth/two-factor.feature | Repeated wrong codes during replacement are rate-limited, not endlessly retriable | auth | administrator | replacement-attempt-cap | adverse | security | medium | covered |
| auth/two-factor.feature | Replacing a device requires password and the current code for an email administrator | auth | administrator | device-replacement | happy | security | high | covered |
| auth/two-factor.feature | Replacing a device uses Google re-auth and the current code for a Google-only administrator | auth | administrator | device-replacement-google | happy | security | high | covered |
| auth/two-factor.feature | The device-replacement endpoint accepts a valid re-authentication and never fails closed with a server error | auth | administrator | replacement-endpoint-contract | adverse | security | high | covered |
| auth/two-factor.feature | The new device is enrolled as a distinct factor and does not collide with the current one | auth | administrator | replacement-distinct-factor | adverse | security | high | covered |
| auth/two-factor.feature | The only Admin manager who loses their device cannot self-recreate from the app | auth | administrator-manager | lost-device-only-manager | adverse | security | medium | covered |
| auth/two-factor.feature | Two-factor cannot be switched off | auth | administrator | no-self-disable | adverse | security | high | covered |
| design-system/component-accessibility.feature | A disabled control is non-interactive and announced as disabled | design-system | assistive-tech | disabled-control | edge | accessibility | medium | covered |
| design-system/component-accessibility.feature | Components render consistently across supported browsers | design-system | end-user | cross-browser | edge | functional | medium | covered |
| design-system/component-accessibility.feature | Grayscale components meet WCAG 2.2 AA contrast | design-system | assistive-tech | grayscale-contrast | boundary | accessibility | high | covered |
| design-system/component-accessibility.feature | The alert announces errors to screen readers | design-system | assistive-tech | alert-a11y | happy | accessibility | high | covered |
| design-system/component-accessibility.feature | The button is keyboard operable with a visible focus state | design-system | assistive-tech | button-a11y | happy | accessibility | high | covered |
| design-system/component-accessibility.feature | The input exposes its label and invalid state to assistive tech | design-system | assistive-tech | input-a11y | happy | accessibility | high | covered |
| design-system/components.feature | A Card renders in a brand colour with the correct text colour | design-system | administrator | card-colour-variant | happy | functional | medium | covered |
| design-system/components.feature | A data table keeps semantic roles and offers a row-actions control | design-system | assistive-tech | table-actions | happy | accessibility | high | covered |
| design-system/components.feature | A Hover Card exposes its content when open | design-system | assistive-tech | hover-card-content | happy | functional | medium | covered |
| design-system/components.feature | A Toast announces itself and shows its icon before the header | design-system | assistive-tech | toast-a11y | happy | accessibility | high | covered |
| design-system/components.feature | The button is disabled consistently at every size | design-system | assistive-tech | button-disabled-all-sizes | negative | accessibility | medium | covered |
| design-system/migration.feature | Removing the unused Banner component changes nothing a user can see | design-system | administrator | banner-dead-code-removed | happy | functional | low | covered |
| design-system/migration.feature | Removing the unused Banner component removes no security-relevant surface | design-system | administrator | banner-dead-code-removed-security | adverse | security | low | covered |
| design-system/migration.feature | Retiring LegacyButton changes no auth behaviour on the affected screens | design-system | administrator | legacybutton-retired-security | adverse | security | low | covered |
| design-system/migration.feature | The app shell (side nav + error screens) uses design-system components with behaviour parity | design-system | administrator | shell-migrated | happy | functional | high | covered |
| design-system/migration.feature | The auth screens share the design-system AuthCard shell with behaviour parity | design-system | administrator | auth-card-migrated | happy | functional | high | covered |
| design-system/migration.feature | The auth-card migration preserves the screens' security properties | design-system | administrator | auth-card-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The confirm and session-expired actions render on the shadcn Button after LegacyButton is retired | design-system | administrator | legacybutton-retired | happy | functional | medium | covered |
| design-system/migration.feature | The continue and session-expired layout migration preserves the token-on-click and safe-redirect behaviour | design-system | administrator | confirm-expired-layout-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The continue and session-expired screens render with design-system utilities after dropping the CSS Module | design-system | administrator | confirm-expired-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The forgot-password and verification screens render with design-system utilities after dropping the CSS Module | design-system | administrator | form-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The forgot-password screen uses design-system components with behaviour parity | design-system | end-user | forgot-password-migrated | happy | functional | high | covered |
| design-system/migration.feature | The form-screen layout migration keeps the enumeration-safe and no-detail behaviour | design-system | administrator | form-layout-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The MFA-enrol layout migration preserves the enrolment and lockout behaviour | design-system | administrator | mfa-enrol-layout-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The notice screens render their content with design-system utilities after dropping the CSS Module | design-system | administrator | notice-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The notice-screen layout migration keeps the enumeration-safe copy | design-system | administrator | notice-layout-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The session-timeout warning dialog uses design-system components with behaviour parity | design-system | end-user | session-warning-migrated | happy | functional | high | covered |
| design-system/migration.feature | The set-new-password screen uses design-system components with behaviour parity | design-system | end-user | reset-password-migrated | happy | functional | high | covered |
| design-system/migration.feature | The sign-in and reset layout migration preserves the credential-handling behaviour | design-system | administrator | signin-reset-layout-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The sign-in and set-new-password screens render with design-system utilities after dropping the CSS Module | design-system | administrator | signin-reset-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The sign-in screen uses design-system components with behaviour parity | design-system | end-user | signin-migrated | happy | functional | high | covered |
| design-system/migration.feature | The Turnstile and session-warning migration preserves the bot-check reset and the alertdialog focus trap | design-system | administrator | turnstile-warndialog-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The Turnstile slot and session-warning dialog render with design-system utilities after dropping the CSS Module | design-system | administrator | turnstile-warndialog-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The two-factor card and device-replacement modal use design-system components with behaviour parity | design-system | end-user | settings-2fa-migrated | happy | functional | high | covered |
| design-system/migration.feature | The two-factor card and replacement modal render with design-system utilities after dropping the CSS Module | design-system | administrator | twofactor-card-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The two-factor card layout migration preserves the re-authentication and replacement safeguards | design-system | administrator | twofactor-card-security-parity | adverse | security | high | covered |
| design-system/migration.feature | The two-factor enrolment wizard renders with design-system utilities after dropping the CSS Module | design-system | administrator | mfa-enrol-layout-migrated | happy | functional | medium | covered |
| design-system/migration.feature | The two-factor enrolment wizard uses design-system components with behaviour parity | design-system | end-user | mfa-enrol-migrated | happy | functional | high | covered |
| design-system/theme.feature | Brand colour text pairs meet WCAG AAA contrast | design-system | assistive-tech | brand-contrast | happy | accessibility | high | covered |
| design-system/theme.feature | Dark mode flips the semantic roles without changing components | design-system | administrator | brand-theme-dark | happy | functional | low | covered |
| design-system/theme.feature | The application uses the Bold Pines brand colours in light mode | design-system | administrator | brand-theme | happy | functional | medium | covered |
| ops/ag-grid-enterprise-guard.feature | Activating an Enterprise licence key fails the gate | ops | maintainer | ag-grid-license-key-blocked | edge | release-safety | high | covered |
| ops/ag-grid-enterprise-guard.feature | AG Grid Community imports pass the gate | ops | maintainer | ag-grid-community-allowed | happy | release-safety | medium | covered |
| ops/ag-grid-enterprise-guard.feature | An AG Grid Enterprise import fails the gate loud | ops | maintainer | ag-grid-enterprise-import-blocked | adverse | release-safety | high | covered |
| ops/ag-grid-enterprise-guard.feature | The guard is the sole detector of an Enterprise import | ops | maintainer | ag-grid-guard-is-load-bearing | edge | release-safety | high | covered |
| ops/ci-supabase-start.feature | A healthy start brings the stack up from a clean slate | ops | maintainer | ci-supabase-start-clean | happy | release-safety | high | covered |
| ops/ci-supabase-start.feature | A persistent start failure is bounded and fails loud | ops | maintainer | ci-supabase-start-bounded | boundary | release-safety | high | covered |
| ops/ci-supabase-start.feature | A transient port-bind failure self-heals instead of failing the job | ops | maintainer | ci-supabase-start-heals | adverse | release-safety | high | covered |
| ops/ci-supabase-start.feature | Every CI Supabase boot routes through the one launcher | ops | maintainer | ci-supabase-start-one-owner | edge | release-safety | medium | covered |
| ops/deploy-safety.feature | A failure before the Vercel deploy does not trigger a rollback | ops | maintainer | deploy-rollback-scoped | edge | release-safety | medium | covered |
| ops/deploy-safety.feature | A healthy production deploy passes its smoke test and stays live | ops | maintainer | deploy-smoke-passes | happy | release-safety | high | covered |
| ops/deploy-safety.feature | A production deploy that fails its smoke test is automatically rolled back | ops | maintainer | deploy-smoke-auto-rollback | adverse | release-safety | high | covered |
| ops/migration-shadow-apply.feature | A migration that fails to execute fails before production is touched | ops | maintainer | shadow-apply-blocks-broken | adverse | release-safety | high | covered |
| ops/migration-shadow-apply.feature | A migration-list format drift is caught instead of passing vacuously | ops | maintainer | shadow-apply-detects-noop | edge | release-safety | medium | covered |
| ops/migration-shadow-apply.feature | Migrations that execute cleanly on the real stack proceed to the real push | ops | maintainer | shadow-apply-passes | happy | release-safety | high | covered |
| ops/migration-shadow-apply.feature | The applied-check reads the CLI's stable JSON contract, not the rendered table | ops | maintainer | shadow-apply-stable-contract | happy | release-safety | high | covered |
| ops/migration-shadow-apply.feature | The shadow stack is a fresh local Supabase, never a production clone | ops | maintainer | shadow-apply-no-prod-data | boundary | security | high | covered |
| ops/observability.feature | A server failure is recorded in both the operational log and Sentry | ops | maintainer | observability-dual-sink | happy | reliability | medium | covered |
| ops/observability.feature | Errors reach Sentry scrubbed, with a request id and user id but never an email | ops | maintainer | observability-scrubbed-reports | happy | compliance | high | covered |
| ops/observability.feature | Ten failed sign-ins in five minutes raise an alert | ops | administrator-manager | observability-failed-sign-ins-alert | adverse | security | high | covered |
| ops/observability.feature | With no DSN configured nothing is sent and the app is unaffected | ops | maintainer | observability-inert-until-configured | edge | reliability | low | covered |
| ops/renovate-auto-patching.feature | A major update is never auto-merged | ops | maintainer | renovate-holds-major | adverse | release-safety | high | covered |
| ops/renovate-auto-patching.feature | A patch update auto-merges once required CI is green | ops | maintainer | renovate-automerges-safe | happy | release-safety | high | covered |
| ops/renovate-auto-patching.feature | A security advisory is fast-tracked ahead of the weekly schedule | ops | maintainer | renovate-security-fastpath | edge | release-safety | high | covered |
| ops/renovate-auto-patching.feature | The committed config cannot drift into an unsafe shape | ops | maintainer | renovate-config-safety | boundary | release-safety | high | covered |
| ops/ruleset-drift.feature | Live protection matching the committed source passes the drift check | ops | maintainer | ruleset-drift-none | happy | release-safety | high | covered |
| ops/ruleset-drift.feature | Out-of-band weakening of protection is caught and alerts | ops | maintainer | ruleset-drift-detected | adverse | release-safety | high | covered |
| ops/ruleset-drift.feature | The drift check is inert until the admin secret is configured | ops | maintainer | ruleset-drift-inert | boundary | release-safety | medium | covered |
| ops/ruleset-drift.feature | The drift detector never changes protection | ops | maintainer | ruleset-drift-readonly | edge | release-safety | high | covered |
| ops/ruleset-reconcile.feature | A non-admin run stops loud before any write | ops | maintainer | ruleset-nonadmin-refused | adverse | release-safety | high | covered |
| ops/ruleset-reconcile.feature | A write that did not actually change protection fails the run | ops | maintainer | ruleset-silent-noop-caught | edge | release-safety | high | covered |
| ops/ruleset-reconcile.feature | An admin apply is confirmed against the committed source of truth | ops | maintainer | ruleset-apply-verified | happy | release-safety | high | covered |
| ops/ruleset-reconcile.feature | The CI reconcile is inert until the admin secret is configured | ops | maintainer | ruleset-ci-inert | boundary | release-safety | medium | covered |
| ops/security-headers.feature | Every response carries the browser security headers | ops | anonymous | security-headers-present | happy | security | high | covered |
| ops/security-headers.feature | Only the origins the app actually calls are allowed | ops | anonymous | csp-allowlist | boundary | security | medium | covered |
| ops/security-headers.feature | Scripts are governed by a per-request nonce, not an inline escape hatch | ops | anonymous | csp-nonce | happy | security | high | covered |
| ops/security-headers.feature | The CSP ships report-only until staging is confirmed, then enforces by toggle | ops | maintainer | csp-report-only-default | happy | release-safety | medium | covered |
| parties/admin-corrections-queue.feature | A clear queue shows an explicit empty state | parties | administrator | queue-empty | boundary | functional | medium | covered |
| parties/admin-corrections-queue.feature | A load failure shows an error state with retry | parties | administrator | queue-error | negative | reliability | medium | covered |
| parties/admin-corrections-queue.feature | An administrator filters the queue by status | parties | administrator | queue-filter | edge | functional | low | covered |
| parties/admin-corrections-queue.feature | Each row links to the party's sources manager | parties | administrator | queue-route-to-manager | happy | functional | medium | covered |
| parties/admin-corrections-queue.feature | The queue lists exactly the sources that still need attention | parties | administrator | queue-lists-attention | happy | functional | high | covered |
| parties/admin-corrections-queue.feature | The queue orders the most urgent gaps first | parties | administrator | queue-worst-first | edge | functional | medium | covered |
| parties/admin-leadership.feature | An administrator saves valid officers and organs | parties | administrator | leadership-edit-happy | happy | functional | high | covered |
| parties/admin-leadership.feature | An officer fact can be linked to one of the party's sources | parties | administrator | leadership-source-link | edge | functional | medium | covered |
| parties/admin-leadership.feature | An officer left unnamed is stored as an explicit vacant seat | parties | administrator | leadership-vacant-seat | boundary | functional | medium | covered |
| parties/admin-leadership.feature | An officer without a role is blocked and reported inline | parties | administrator | leadership-role-required | negative | functional | high | covered |
| parties/admin-leadership.feature | Opening the leadership editor for an unknown party shows the not-found page | parties | administrator | leadership-unknown-slug | negative | functional | low | covered |
| parties/admin-leadership.feature | Reordered organs are saved in a dense, canonical order | parties | administrator | leadership-organ-order | edge | functional | medium | covered |
| parties/admin-party-directory.feature | A failed load shows an error state that can be retried | parties | administrator | admin-directory-error-retry | adverse | reliability | medium | covered |
| parties/admin-party-directory.feature | A filter combination that matches nothing shows a no-results state, not an error | parties | administrator | admin-directory-no-results | negative | functional | medium | covered |
| parties/admin-party-directory.feature | A row opens the party draft to edit or its public profile to view | parties | administrator | admin-directory-open-record | happy | functional | medium | covered |
| parties/admin-party-directory.feature | An empty register invites adding the first party | parties | administrator | admin-directory-empty | edge | functional | low | covered |
| parties/admin-party-directory.feature | Live search narrows the list by name or abbreviation | parties | administrator | admin-directory-search | happy | functional | medium | covered |
| parties/admin-party-directory.feature | The directory data requires a signed-in administrator | parties | anonymous | admin-directory-requires-session | permission | security | high | covered |
| parties/admin-party-directory.feature | The directory is a semantic table with one page heading and an announced completeness meter | parties | assistive-tech | admin-directory-a11y | happy | accessibility | high | covered |
| parties/admin-party-directory.feature | The directory lists every party with its derived status and completeness | parties | administrator | admin-directory-list | happy | functional | high | covered |
| parties/admin-party-directory.feature | The list can be sorted by name, completeness or most recently updated | parties | administrator | admin-directory-sort | happy | functional | low | covered |
| parties/admin-party-directory.feature | The Registration, Level and Source facets filter the list | parties | administrator | admin-directory-facets | happy | functional | medium | covered |
| parties/admin-party-edit.feature | An active coalition cannot carry an end date | parties | administrator | party-coalition-active-no-end | edge | functional | medium | covered |
| parties/admin-party-edit.feature | An administrator adds a party with the required identity and registration fields | parties | administrator | party-add-happy | happy | functional | high | covered |
| parties/admin-party-edit.feature | Controlled fields are chosen from fixed vocabularies, never free text | parties | administrator | party-controlled-vocab | edge | functional | medium | covered |
| parties/admin-party-edit.feature | Editing an existing party prefills every section from its draft | parties | administrator | party-edit-prefill | happy | functional | medium | covered |
| parties/admin-party-edit.feature | Editing an unknown party slug shows the not-found page | parties | administrator | party-edit-unknown | negative | functional | low | covered |
| parties/admin-party-edit.feature | Every field is labelled and its error is linked, with one page heading | parties | assistive-tech | party-form-a11y | happy | accessibility | high | covered |
| parties/admin-party-edit.feature | Ideology and position are labelled as party self-described | parties | administrator | party-self-described | boundary | compliance | high | covered |
| parties/admin-party-edit.feature | Optional fields left blank are stored as explicit missing values, not empty text | parties | administrator | party-missing-values-explicit | boundary | functional | medium | covered |
| parties/admin-party-edit.feature | Saving with required fields missing is blocked and reported inline | parties | administrator | party-add-validation | negative | functional | high | covered |
| parties/admin-party-edit.feature | The form states that saving does not persist yet | parties | administrator | party-draft-seam-honest | boundary | functional | medium | covered |
| parties/admin-sources-verification.feature | A correction is appended to the audit trail and never overwrites prior history | parties | administrator | sources-correction-append-only | boundary | compliance | high | covered |
| parties/admin-sources-verification.feature | A correction with an empty note is rejected at the edge | parties | administrator | sources-correction-note-required | negative | functional | medium | covered |
| parties/admin-sources-verification.feature | A source that was never verified shows an explicit placeholder | parties | administrator | sources-missing-verified-placeholder | boundary | functional | low | covered |
| parties/admin-sources-verification.feature | A source with a malformed URL is blocked on save | parties | administrator | sources-bad-url | negative | functional | medium | covered |
| parties/admin-sources-verification.feature | An administrator saves a valid sources list | parties | administrator | sources-edit-happy | happy | functional | high | covered |
| parties/admin-sources-verification.feature | Verifying a source stamps the date and marks it official | parties | administrator | sources-verify | happy | functional | high | covered |
| parties/party-directory.feature | A search that matches nothing shows a helpful empty state, not an error | parties | end-user | directory-search-empty | negative | functional | medium | covered |
| parties/party-directory.feature | An unknown party slug returns not-found, never a broken page | parties | end-user | directory-unknown-party | negative | functional | low | covered |
| parties/party-directory.feature | Before go-live the public surface is hidden, never exposed and never bounced to admin sign-in | parties | anonymous | launch-gate-fail-closed | adverse | security | high | covered |
| parties/party-directory.feature | Live search narrows the list by name, abbreviation or symbol | parties | end-user | directory-search | happy | functional | high | covered |
| parties/party-directory.feature | Not-yet-built facets are disabled and announced as coming soon | parties | assistive-tech | directory-pending-facets | boundary | accessibility | medium | covered |
| parties/party-directory.feature | Selecting a party opens its profile | parties | end-user | directory-open-profile | happy | functional | medium | covered |
| parties/party-directory.feature | The directory is keyboard-operable with one page heading and a current nav item | parties | assistive-tech | directory-a11y | happy | accessibility | high | covered |
| parties/party-directory.feature | The directory lists every registered party on first load | parties | end-user | directory-list | happy | functional | high | covered |
| parties/party-directory.feature | The public app is released, and can be hidden again, by the launch flag alone | parties | maintainer | launch-gate-kill-switch | edge | release-safety | high | covered |
| parties/party-directory.feature | The Registered quick filter keeps only registered parties | parties | end-user | directory-quick-filter | happy | functional | medium | covered |
| platform/url-safety.feature | A dangerous scheme hidden with a tab, newline or control character is still rejected | platform | anonymous | url-safety-obfuscated-scheme | adverse | security | high | covered |
| platform/url-safety.feature | A non-authority contact scheme is told apart from an authority URL | platform | administrator | url-safety-contact-handle | edge | functional | medium | covered |
| platform/url-safety.feature | A non-http(s) scheme is rejected by allowlist, with no blocklist needed | platform | administrator | url-safety-reject-non-http | negative | security | high | covered |
| platform/url-safety.feature | A service may not re-implement URL parsing or a scheme check | platform | developer | url-safety-single-owner | boundary | functional | medium | covered |
| platform/url-safety.feature | An absolute http(s) URL is accepted as a source link | platform | administrator | url-safety-http-allowlist | happy | security | high | covered |
| politicians/ai-populate.feature | A proposed empty value is never stored | politicians | administrator | ai-populate-no-blank | boundary | functional | medium | covered |
| politicians/ai-populate.feature | A proposed value with no source is not applied | politicians | administrator | ai-populate-no-source | error | functional | high | covered |
| politicians/ai-populate.feature | AI population never publishes a record | politicians | administrator | ai-populate-draft | adverse | compliance | high | covered |
| politicians/ai-populate.feature | An already AI-populated field shows its source | politicians | administrator | ai-populate-provenance | happy | functional | high | covered |
| politicians/ai-populate.feature | Requesting population of a descriptive field is a draft-only, honest deferral | politicians | administrator | ai-populate-request | happy | functional | high | covered |
| politicians/ai-populate.feature | Requesting population with no field chosen asks for a selection | politicians | administrator | ai-populate-empty | empty-overflow | functional | low | covered |
| politicians/ai-populate.feature | The pronoun is never offered for AI population | politicians | administrator | ai-populate-pronoun | negative | security | high | covered |
| politicians/ai-populate.feature | The record's identity is never offered for AI population | politicians | administrator | ai-populate-identity | negative | security | high | covered |
| politicians/bulk-operations.feature | A bulk action on no selection cannot run | politicians | administrator | bulk-empty | empty-overflow | functional | low | covered |
| politicians/bulk-operations.feature | A bulk change touches only the selected records | politicians | administrator | bulk-only-intended | negative | functional | high | covered |
| politicians/bulk-operations.feature | A bulk party change couples a dated, sourced timeline event | politicians | administrator | bulk-change-party-timeline | happy | compliance | high | covered |
| politicians/bulk-operations.feature | A party change needs a valid http(s) source and a date | politicians | administrator | bulk-change-party-source | error | security | high | covered |
| politicians/bulk-operations.feature | A published record cannot be bulk-deleted | politicians | administrator | bulk-delete-published | adverse | compliance | high | covered |
| politicians/bulk-operations.feature | A record already in the target party is skipped | politicians | administrator | bulk-change-party-skip | boundary | functional | medium | covered |
| politicians/bulk-operations.feature | A run reports per-record outcomes and offers only failures for retry | politicians | administrator | bulk-partial-failure | concurrency | reliability | high | covered |
| politicians/bulk-operations.feature | Deleted records are recoverable | politicians | administrator | bulk-delete-recoverable | happy | functional | medium | covered |
| politicians/bulk-operations.feature | Send to review skips records that are not drafts | politicians | administrator | bulk-send-review | happy | functional | high | covered |
| politicians/channels-editor.feature | A channel can be added and removed | politicians | administrator | channels-editor-crud | happy | functional | high | covered |
| politicians/channels-editor.feature | A channel handle is constrained against unsafe schemes | politicians | administrator | channels-editor-url-safety | negative | security | high | covered |
| politicians/channels-editor.feature | A channel is blocked from publishing until it has a handle and is verified | politicians | administrator | channels-editor-verified-gate | boundary | functional | high | covered |
| politicians/channels-editor.feature | A valid save reports the changes are not yet saved, rather than faking a success | politicians | administrator | channels-editor-honest | boundary | functional | high | covered |
| politicians/channels-editor.feature | A website kind must be a full http(s) URL | politicians | administrator | channels-editor-website-url | negative | functional | high | covered |
| politicians/channels-editor.feature | An unsafe scheme obfuscated with a tab, newline or control character is still rejected | politicians | anonymous | channels-editor-url-obfuscation | adverse | security | high | covered |
| politicians/channels-editor.feature | An unverified channel is held back, never shown as official | politicians | administrator | channels-editor-unverified-held | edge | functional | high | covered |
| politicians/channels-editor.feature | Every field and control has a visible, associated label and errors are text | politicians | assistive-tech | channels-editor-a11y | edge | accessibility | high | covered |
| politicians/channels-editor.feature | Saving is blocked when a channel has no handle | politicians | administrator | channels-editor-required | negative | functional | high | covered |
| politicians/channels-editor.feature | The editor nudges for a how-we-verify note once there is a channel | politicians | administrator | channels-editor-how-we-verify | edge | functional | medium | covered |
| politicians/channels-editor.feature | The editor starts empty, with an add control and the how-we-verify block | politicians | administrator | channels-editor-open | happy | functional | high | covered |
| politicians/csv-import.feature | A cell that looks like a spreadsheet formula is flagged (CSV injection) | politicians | anonymous | csv-import-formula-injection | adverse | security | high | covered |
| politicians/csv-import.feature | A clean row that matches nothing is imported as a New draft | politicians | administrator | csv-import-new | happy | functional | high | covered |
| politicians/csv-import.feature | A clean row that strongly matches an existing record is labelled Update | politicians | administrator | csv-import-update | happy | functional | high | covered |
| politicians/csv-import.feature | A file missing a required column fails with a clear message | politicians | administrator | csv-import-missing-column | error | functional | medium | covered |
| politicians/csv-import.feature | A file over the row limit is rejected whole, not processed partway | politicians | administrator | csv-import-too-many-rows | empty-overflow | reliability | medium | covered |
| politicians/csv-import.feature | A pronoun is never guessed from the name | politicians | administrator | csv-import-pronoun-not-inferred | edge | functional | high | covered |
| politicians/csv-import.feature | A row whose source is not an http(s) URL is flagged | politicians | administrator | csv-import-flag-bad-source | negative | security | high | covered |
| politicians/csv-import.feature | A row with no primary source is flagged and held back | politicians | administrator | csv-import-flag-no-source | negative | security | high | covered |
| politicians/csv-import.feature | An ambiguous possible duplicate is flagged for a human, but a strong match is not | politicians | administrator | csv-import-flag-possible-duplicate | adverse | functional | medium | covered |
| politicians/csv-import.feature | Committing says plainly that nothing is saved yet | politicians | administrator | csv-import-not-saved-yet | happy | functional | high | covered |
| politicians/csv-import.feature | The screen is operable and understandable with assistive technology | politicians | assistive-tech | csv-import-a11y | edge | accessibility | high | covered |
| politicians/csv-import.feature | Two rows describing the same person in one file are flagged | politicians | administrator | csv-import-flag-within-file-duplicate | adverse | functional | medium | covered |
| politicians/politician-create.feature | A likely duplicate is detected before saving and offers a comparison | politicians | administrator | politician-create-duplicate | adverse | functional | high | covered |
| politicians/politician-create.feature | A primary source is required and must be a valid http(s) URL | politicians | administrator | politician-create-source | boundary | functional | high | covered |
| politicians/politician-create.feature | A validated record reports that it is not yet saved, rather than faking a success | politicians | administrator | politician-create-honest | boundary | functional | high | covered |
| politicians/politician-create.feature | A write-path failure shows the shared sentence for its §8.4 code, never a raw code | politicians | administrator | politician-create-error-code | error | functional | high | covered |
| politicians/politician-create.feature | Every field has a visible, associated label and errors are announced | politicians | assistive-tech | politician-create-a11y | edge | accessibility | high | covered |
| politicians/politician-create.feature | Submitting an incomplete form shows a clear error on each missing field | politicians | administrator | politician-create-validation | negative | functional | high | covered |
| politicians/politician-create.feature | The administrator can create anyway when the match is a genuinely different person | politicians | administrator | politician-create-anyway | edge | functional | medium | covered |
| politicians/politician-create.feature | The create form collects the required fields with visible labels | politicians | administrator | politician-create-open | happy | functional | high | covered |
| politicians/politician-create.feature | The LGA is required only for an LGA-level office | politicians | administrator | politician-create-lga | edge | functional | medium | covered |
| politicians/politician-create.feature | The primary source is constrained to an http or https URL | politicians | administrator | politician-create-url-safety | negative | security | medium | covered |
| politicians/politician-detail.feature | A complete, sourced, verified record reports that nothing needs attention | politicians | administrator | politician-detail-clean | boundary | functional | medium | covered |
| politicians/politician-detail.feature | A missing last-checked date is shown as "Unavailable", never blank | politicians | administrator | politician-detail-unavailable | boundary | functional | low | covered |
| politicians/politician-detail.feature | An unknown record is a 404, not a broken or empty page | politicians | administrator | politician-detail-unknown | negative | functional | high | covered |
| politicians/politician-detail.feature | Opening a record from the list shows its detail with the grouped IA | politicians | administrator | politician-detail-open | happy | functional | high | covered |
| politicians/politician-detail.feature | Reader flags are shown separately from the editor's task list | politicians | administrator | politician-detail-reader-flags | edge | functional | medium | covered |
| politicians/politician-detail.feature | Sections that have no editor yet say so plainly, with no fake controls | politicians | administrator | politician-detail-sections | edge | functional | medium | covered |
| politicians/politician-detail.feature | The grouped navigation is operable by keyboard and screen reader | politicians | assistive-tech | politician-detail-tabs | edge | accessibility | high | covered |
| politicians/politician-detail.feature | The Overview lists the fixable items that need an editor's attention | politicians | administrator | politician-detail-overview | happy | functional | high | covered |
| politicians/politicians-list.feature | A missing value is shown as "unavailable", never invented or blank | politicians | administrator | politicians-unavailable | boundary | functional | low | covered |
| politicians/politicians-list.feature | A search that matches nothing shows a helpful empty state, not an error | politicians | administrator | politicians-search-empty | negative | functional | medium | covered |
| politicians/politicians-list.feature | Clearing the filters from the empty state restores the full list | politicians | administrator | politicians-clear-filters | edge | functional | medium | covered |
| politicians/politicians-list.feature | Live search narrows the list by name, office or constituency | politicians | administrator | politicians-search | happy | functional | high | covered |
| politicians/politicians-list.feature | The list shows every politician record across all statuses on first load | politicians | administrator | politicians-list | happy | functional | high | covered |
| politicians/politicians-list.feature | The status quick filter keeps only records in the chosen status | politicians | administrator | politicians-status-filter | happy | functional | medium | covered |
| politicians/politicians-list.feature | Trust signals are conveyed as text, not by colour or a mouse-only tooltip | politicians | assistive-tech | politicians-trust-signals | edge | accessibility | high | covered |
| politicians/positions-editor.feature | A position can be added and removed | politicians | administrator | positions-editor-crud | happy | functional | high | covered |
| politicians/positions-editor.feature | A position is blocked from publishing until it has an issue, a stance and a dated-source quote | politicians | administrator | positions-editor-publish-rules | boundary | functional | high | covered |
| politicians/positions-editor.feature | A position marked "no verified position yet" is withheld, not published blank | politicians | administrator | positions-editor-no-verified | edge | functional | medium | covered |
| politicians/positions-editor.feature | A quote source is constrained to an http or https URL | politicians | administrator | positions-editor-url-safety | negative | security | medium | covered |
| politicians/positions-editor.feature | A quote source without a date does not satisfy the dated-source rule | politicians | administrator | positions-editor-dated-source | boundary | functional | high | covered |
| politicians/positions-editor.feature | A valid save reports the changes are not yet saved, rather than faking a success | politicians | administrator | positions-editor-honest | boundary | functional | high | covered |
| politicians/positions-editor.feature | Every field and control has a visible, associated label and errors are text | politicians | assistive-tech | positions-editor-a11y | edge | accessibility | high | covered |
| politicians/positions-editor.feature | Every position carries the fact-or-opinion marker | politicians | administrator | positions-editor-fact-opinion | edge | functional | medium | covered |
| politicians/positions-editor.feature | Quotes can be added to and removed from a position | politicians | administrator | positions-editor-nested-quotes | happy | functional | high | covered |
| politicians/positions-editor.feature | Saving is blocked when a position has no issue | politicians | administrator | positions-editor-issue-required | negative | functional | high | covered |
| politicians/positions-editor.feature | The editor starts empty and can add a position | politicians | administrator | positions-editor-open | happy | functional | high | covered |
| politicians/profile-editor.feature | A save against a stale version is refused as a conflict, overwriting nothing | politicians | administrator | profile-editor-conflict | concurrency | reliability | high | covered |
| politicians/profile-editor.feature | A valid save carries the version it read and the version a write will store | politicians | administrator | profile-editor-version | happy | functional | high | covered |
| politicians/profile-editor.feature | A valid save reports that the changes are not yet saved, rather than faking a success | politicians | administrator | profile-editor-honest | boundary | functional | high | covered |
| politicians/profile-editor.feature | A write failure is shown as a plain sentence, never a raw error code | politicians | administrator | profile-editor-error-code | error | functional | high | covered |
| politicians/profile-editor.feature | An invalid draft is rejected on its fields before any version conflict is considered | politicians | administrator | profile-editor-conflict-order | edge | functional | medium | covered |
| politicians/profile-editor.feature | An optional field can be marked unavailable instead of left blank | politicians | administrator | profile-editor-unavailable | boundary | functional | high | covered |
| politicians/profile-editor.feature | Clearing a required identity field blocks the save with a per-field error | politicians | administrator | profile-editor-required | negative | functional | high | covered |
| politicians/profile-editor.feature | Every field and trust control has a visible, associated label and errors are text | politicians | assistive-tech | profile-editor-a11y | edge | accessibility | high | covered |
| politicians/profile-editor.feature | Every record carries a provenance origin of admin, ai, or imported | politicians | administrator | profile-editor-origin | boundary | functional | medium | covered |
| politicians/profile-editor.feature | The AI-populated badge shows only for an AI origin, not an admin or imported one | politicians | administrator | profile-editor-ai-badge | edge | functional | low | covered |
| politicians/profile-editor.feature | The LGA field is required only for an LGA-level office | politicians | administrator | profile-editor-lga | edge | functional | medium | covered |
| politicians/profile-editor.feature | The Profile editor opens seeded from the record, with visible labels | politicians | administrator | profile-editor-open | happy | functional | high | covered |
| politicians/profile-editor.feature | The pronoun is always one of the recorded values and defaults to they/them | politicians | administrator | profile-editor-pronoun | edge | functional | high | covered |
| politicians/profile-editor.feature | The version-conflict notice is announced assertively as text | politicians | assistive-tech | profile-editor-conflict-a11y | edge | accessibility | high | covered |
| politicians/promises-editor.feature | A malformed source URL is rejected on save | politicians | administrator | promises-editor-bad-source | negative | functional | high | covered |
| politicians/promises-editor.feature | A promise can be added and removed | politicians | administrator | promises-editor-crud | happy | functional | high | covered |
| politicians/promises-editor.feature | A promise is blocked from publishing until it has text and a dated source | politicians | administrator | promises-editor-publish-rules | boundary | functional | high | covered |
| politicians/promises-editor.feature | A promise marked unavailable is withheld, not published blank | politicians | administrator | promises-editor-unavailable | edge | functional | medium | covered |
| politicians/promises-editor.feature | A promise source is constrained to an http or https URL | politicians | administrator | promises-editor-url-safety | negative | security | medium | covered |
| politicians/promises-editor.feature | A source without a date does not satisfy the dated-source rule | politicians | administrator | promises-editor-dated-source | boundary | functional | high | covered |
| politicians/promises-editor.feature | A valid save reports the changes are not yet saved, rather than faking a success | politicians | administrator | promises-editor-honest | boundary | functional | high | covered |
| politicians/promises-editor.feature | A write-path failure shows the shared sentence for its §8.4 code, never a raw code | politicians | administrator | promises-editor-error-code | error | functional | high | covered |
| politicians/promises-editor.feature | Every field and control has a visible, associated label and errors are text | politicians | assistive-tech | promises-editor-a11y | edge | accessibility | high | covered |
| politicians/promises-editor.feature | Status definitions are interim and a reason is always captured | politicians | administrator | promises-editor-status-rubric | edge | functional | medium | covered |
| politicians/promises-editor.feature | The editor starts empty and can add a promise | politicians | administrator | promises-editor-open | happy | functional | high | covered |
| politicians/public-profile.feature | A citizen opens a published politician's profile | politicians | anonymous | public-profile-view | happy | functional | high | covered |
| politicians/public-profile.feature | A draft record is not reachable on the public surface | politicians | anonymous | public-profile-draft | negative | security | critical | covered |
| politicians/public-profile.feature | A source link opens safely in a new tab | politicians | anonymous | public-profile-safe-link | adverse | security | high | covered |
| politicians/public-profile.feature | A verified-but-held record is not reachable on the public surface | politicians | anonymous | public-profile-unpublished | negative | security | critical | covered |
| politicians/public-profile.feature | A worth-checking item is shown calmly, not as a verdict | politicians | anonymous | public-profile-worth-checking | edge | compliance | high | covered |
| politicians/public-profile.feature | Every published claim shows its source | politicians | anonymous | public-profile-sources | happy | compliance | high | covered |
| politicians/public-profile.feature | Sections are collapsible with no JavaScript | politicians | assistive-tech | public-profile-accordion | happy | accessibility | high | covered |
| politicians/public-profile.feature | The directory lists published politicians and filters by search | politicians | anonymous | public-directory-search | happy | functional | medium | covered |
| politicians/public-profile.feature | The directory shows an empty state when nothing matches | politicians | anonymous | public-directory-empty | empty-overflow | functional | low | covered |
| politicians/publish-workspace.feature | A clean verified record is published (deferred write), moving it to published | politicians | administrator-manager | publish-happy | happy | functional | critical | covered |
| politicians/publish-workspace.feature | A hard block prevents publishing | politicians | administrator-manager | publish-block | adverse | compliance | critical | covered |
| politicians/publish-workspace.feature | A record that is not verified cannot be published | politicians | administrator-manager | publish-verify-first | negative | functional | critical | covered |
| politicians/publish-workspace.feature | A record that was never published has nothing to discard to | politicians | administrator-manager | discard-no-live | boundary | functional | medium | covered |
| politicians/publish-workspace.feature | A stale version is refused so a concurrent change is not overwritten | politicians | administrator-manager | publish-conflict | concurrency | reliability | critical | covered |
| politicians/publish-workspace.feature | A verified record with no dated source is blocked from publishing | politicians | administrator-manager | publish-source-missing | boundary | functional | high | covered |
| politicians/publish-workspace.feature | Acknowledging the warning allows the AI-populated record to be published | politicians | administrator-manager | publish-ai-ack | happy | functional | medium | covered |
| politicians/publish-workspace.feature | An AI-populated record must be acknowledged by a human before publishing | politicians | administrator-manager | publish-ai-warning | edge | compliance | high | covered |
| politicians/publish-workspace.feature | Discarding unpublished edits reverts a record to its live version | politicians | administrator-manager | discard-happy | happy | functional | medium | covered |
| politicians/publish-workspace.feature | Only a published record can be unpublished | politicians | administrator-manager | unpublish-only-published | negative | functional | high | covered |
| politicians/publish-workspace.feature | Publishing requires a signed-in publisher whose identity is captured | politicians | administrator-manager | publish-identity | permission | security | high | covered |
| politicians/publish-workspace.feature | Unpublishing a live record requires a reason | politicians | administrator-manager | unpublish-reason | error | functional | medium | covered |
| politicians/reviewer-workspace.feature | A missing dated source blocks verifying | politicians | administrator-manager | review-source-missing | boundary | functional | high | covered |
| politicians/reviewer-workspace.feature | A review requires a signed-in reviewer whose identity is captured | politicians | administrator-manager | review-identity | permission | security | high | covered |
| politicians/reviewer-workspace.feature | A reviewer returns a record for correction with a reason | politicians | administrator-manager | review-return | happy | functional | medium | covered |
| politicians/reviewer-workspace.feature | A reviewer verifies a clean record, moving it to verified (not published) | politicians | administrator-manager | review-verify | happy | functional | critical | covered |
| politicians/reviewer-workspace.feature | A write-path failure shows the shared sentence for its §8.4 code, never a raw code | politicians | administrator-manager | review-error-code | error | functional | high | covered |
| politicians/reviewer-workspace.feature | An unexpected failure shows a neutral message, not a fabricated code | politicians | administrator-manager | review-unexpected | adverse | reliability | medium | covered |
| politicians/reviewer-workspace.feature | An unresolved source conflict blocks verifying | politicians | administrator-manager | review-conflict | adverse | compliance | critical | covered |
| politicians/reviewer-workspace.feature | Only a record awaiting review can be reviewed | politicians | administrator-manager | review-wrong-status | negative | functional | medium | covered |
| politicians/reviewer-workspace.feature | Returning a record for correction requires a reason | politicians | administrator-manager | review-return-reason | error | functional | medium | covered |
| politicians/reviewer-workspace.feature | The workspace never claims a save that did not happen | politicians | administrator-manager | review-honest | edge | reliability | high | covered |
| politicians/reviewer-workspace.feature | Verify is refused until every checklist item passes | politicians | administrator-manager | review-verify-gate | negative | functional | high | covered |
| politicians/timeline-editor.feature | A source without a date does not satisfy the dated-source rule | politicians | administrator | timeline-editor-dated-source | boundary | functional | high | covered |
| politicians/timeline-editor.feature | A timeline source is constrained to an http or https URL | politicians | administrator | timeline-editor-url-safety | negative | security | medium | covered |
| politicians/timeline-editor.feature | A valid save reports the changes are not yet saved, rather than faking a success | politicians | administrator | timeline-editor-honest | boundary | functional | high | covered |
| politicians/timeline-editor.feature | An event can be added and removed | politicians | administrator | timeline-editor-crud | happy | functional | high | covered |
| politicians/timeline-editor.feature | An event is blocked from publishing until it has a when, an event and a dated source | politicians | administrator | timeline-editor-publish-rules | boundary | functional | high | covered |
| politicians/timeline-editor.feature | Every event carries a type from the fixed set, including party change | politicians | administrator | timeline-editor-event-types | edge | functional | medium | covered |
| politicians/timeline-editor.feature | Every field and control has a visible, associated label and errors are text | politicians | assistive-tech | timeline-editor-a11y | edge | accessibility | high | covered |
| politicians/timeline-editor.feature | Saving is blocked when the when or the event is missing | politicians | administrator | timeline-editor-required | negative | functional | high | covered |
| politicians/timeline-editor.feature | The "worth checking" flag is a reader marker and does not block publishing | politicians | administrator | timeline-editor-worth-checking | edge | functional | high | covered |
| politicians/timeline-editor.feature | The editor starts empty and can add an event | politicians | administrator | timeline-editor-open | happy | functional | high | covered |
| records/source-link-safe-fetch.feature | A link that never responds is abandoned | records | administrator | safe-fetch-timeout | adverse | security | high | covered |
| records/source-link-safe-fetch.feature | A non-https link is refused | records | administrator | safe-fetch-https-only | negative | security | high | covered |
| records/source-link-safe-fetch.feature | A redirect to a private address is refused even when the first host was public | records | anonymous | safe-fetch-rechecks-redirect-target | adverse | security | critical | covered |
| records/source-link-safe-fetch.feature | A Source URL that resolves to a private address is refused and never fetched | records | anonymous | safe-fetch-blocks-private-address | adverse | security | critical | covered |
| records/source-link-safe-fetch.feature | Redirects are followed up to the cap and then refused | records | administrator | safe-fetch-redirect-budget | boundary | security | high | covered |
| records/source-link-safe-fetch.feature | The check sends no cookies and a fixed user agent | records | administrator | safe-fetch-no-credentials | happy | security | medium | covered |
| settings/profile-and-security.feature | A Google-only account has no password to change | settings | administrator | change-password-google-only | negative | security | medium | covered |
| settings/profile-and-security.feature | A new password shorter than the minimum is refused after the current one is proven | settings | administrator | change-password-weak-new | boundary | security | medium | covered |
| settings/profile-and-security.feature | A wrong current password is rejected and throttled, changing nothing | settings | administrator | change-password-wrong-current | adverse | security | high | covered |
| settings/profile-and-security.feature | An empty or over-long display name is rejected without a write | settings | administrator | edit-display-name-invalid | boundary | functional | low | covered |
| settings/profile-and-security.feature | Changing your own password re-verifies the current one and keeps you signed in | settings | administrator | change-own-password | happy | security | high | covered |
| settings/profile-and-security.feature | Editing your display name updates only your own profile | settings | administrator | edit-own-display-name | happy | functional | medium | covered |
| settings/profile-and-security.feature | Signing out other sessions asks for confirmation first | settings | administrator | settings-sign-out-confirm | happy | security | medium | covered |
| settings/profile-and-security.feature | The old Security URL and the Google re-auth return both land on the Security tab | settings | administrator | settings-security-redirect | edge | functional | low | covered |
| settings/profile-and-security.feature | The Settings tabs and the not-yet-active controls are operable and honest | settings | assistive-tech | settings-tabs-a11y | happy | accessibility | medium | covered |
| settings/profile-and-security.feature | The settings writes only ever touch your own account | settings | administrator | settings-self-only | permission | security | high | covered |
| settings/profile-and-security.feature | The Workspace rules tab is shown only to an Administrator Manager | settings | administrator-manager | settings-workspace-tab-role-aware | permission | functional | low | covered |
| shell/admin-shell.feature | A keyboard user can skip the navigation and reach the main content | shell | assistive-tech | E2E-13 | happy | accessibility | high | covered |
| shell/admin-shell.feature | An automated accessibility scan finds no serious or critical violations | shell | assistive-tech | E2E-14 | happy | accessibility | high | covered |
| shell/admin-shell.feature | The manager navigation entry is hidden for an Administrator | shell | administrator | manager-nav-hidden-shell | permission | accessibility | medium | covered |
| shell/admin-shell.feature | The navigation drawer traps focus and returns it on close | shell | assistive-tech | E2E-13 | happy | accessibility | high | covered |
| shell/admin-shell.feature | The navigation is a rail on desktop and a drawer on small screens | shell | end-user | responsive-nav | happy | functional | medium | covered |
| shell/admin-shell.feature | The password field keeps paste and the correct autocomplete, never exposing the value | shell | end-user | password-field-paste | happy | security | medium | covered |
| shell/admin-shell.feature | The shell renders at the 320px minimum width without horizontal scrolling | shell | end-user | responsive-min-width | boundary | functional | medium | covered |
| shell/admin-shell.feature | The shell shows the administrator's own name, read only from their own profile row | shell | administrator | shell-identity-own-name | permission | security | medium | covered |
| terms/accept-terms.feature | A new version forces an existing administrator to accept again | terms | administrator | E2E-15 | happy | security | high | covered |
| terms/accept-terms.feature | A newly invited administrator is sent to terms first and acceptance is recorded | terms | administrator | E2E-15 | happy | security | critical | covered |
| terms/accept-terms.feature | A recorded acceptance cannot be changed or deleted | terms | maintainer | immutable-consent-record | adverse | compliance | high | covered |
| terms/accept-terms.feature | Accepting a version that is no longer current is rejected as a conflict | terms | administrator | stale-version-rejected | adverse | security | high | covered |
| terms/accept-terms.feature | Declining signs the administrator out | terms | end-user | decline-signs-out | happy | functional | medium | covered |
| terms/accept-terms.feature | Submitting the same acceptance twice records it once | terms | administrator | idempotent-accept | edge | reliability | medium | covered |
| terms/accept-terms.feature | The acceptance is reachable and operable by keyboard with an explicit affirmative act | terms | assistive-tech | terms-a11y | happy | accessibility | high | covered |
| terms/accept-terms.feature | Until acceptance a signed-in administrator can read only their own profile row | terms | administrator | terms-data-gate | permission | security | critical | covered |
