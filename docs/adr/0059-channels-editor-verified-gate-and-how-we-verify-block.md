# 0059. The Channels editor gates publishing on an admin-asserted "verified", not a dated source, and pairs the rows with a record-level "How we verify" block

Date: 2026-12-15

## Status

Accepted. Applies the editor pattern fixed by ADR-0056/0057/0058 to the Channels editor (§4.8), rendering
inside the detail shell's Identity & career group
([ADR-0053](0053-politician-detail-shell-grouped-ia-and-overview-seam.md)). It is the first editor whose rows
are **not** †-trust-layer claims, so its publish rule and trust mechanism differ from the claim editors.

## Context

§4.8 asks for a full CRUD Channels editor over `channels` — each with a `kind` (website / x / facebook /
other), a `handle_or_url`, and an admin `verified` boolean — **plus** a record-level `how_we_verify` content
block. It drives the public "Official pages" surface (1.1.7). The same forces as ADR-0054–0058 carry over: the
**admin write/workflow path is Phase 2**, and a **"Save" that silently does nothing is a lie**.

What is different here, and why it matters:

- **A channel is not a †-trust-layer claim.** The §2 schema (line 58) gives `channels` no per-item source, no
  dated source, no fact/opinion marker — unlike promises/positions/timeline. So the §5 "no publish without a
  dated source" rule does **not** apply per channel. The trust mechanism is instead (a) an admin-asserted
  `verified` flag per channel, and (b) the record-level `how_we_verify` prose explaining how the pages were
  confirmed.
- **An unverified channel is a needs-attention item** (§95). Showing an unconfirmed page as "official" on a
  political-accountability platform is exactly the kind of unearned trust TrackPoli must avoid.
- **Handle-or-URL is heterogeneous and partly user-controlled.** A website is a URL; a social channel may be a
  bare handle (`@okonkwo`) or a URL. Whatever it is, it may later be rendered as a link, so a dangerous href
  scheme must never pass.

## Decision

1. **Reuse the edit seam, deferring implementation** (as ADR-0054–0058). `saveChannelsDraft(input)` is the
   single async entry point; its signature is the contract. It takes the full draft — `{ channels, howWeVerify }`
   — validates, and on a clean pass returns `write-path-pending` WITHOUT persisting. It carries an `error` arm
   plus a `try/catch/finally` backstop in the component.

2. **The publish rule is "verified", not "dated source".** `publishBlockers(channel)` blocks on a missing
   handle (`no-handle`) and on `!verified` (`unverified`). A channel with a handle that is verified is
   publishable; an unverified channel is held back. This is the deliberate, spec-driven departure from the
   claim editors, encoded in the service and tested.

3. **URL safety is enforced by kind, in the service, via the URL parser (not a raw-string blocklist).**
   `channelHandleError(kind, value)`: a `website` must be a full http(s) URL; a social/other kind may be a bare
   handle, **but** a dangerous href scheme (`javascript:`/`data:`/`vbscript:`) is rejected for every kind, and a
   value that parses as an authority URL (has a host, e.g. `ftp://…`) must be http(s). A handle that merely
   contains a colon (`WhatsApp: 0800…`, `tel:…`) is accepted. The scheme is detected from the URL parser's
   **normalized** `protocol`, NOT a raw-string regex: the fresh-context review found that a raw blocklist is
   bypassable by hiding the scheme with an interior tab/newline or a leading control char (`java\tscript:…`),
   which a browser strips before executing the href. The WHATWG URL parser strips exactly those characters, so
   testing the parsed protocol closes the bypass. (Defense in depth: the Phase-2 public renderer should also
   linkify only http(s) and render anything else as text.) This is `owasp-secure-coding-bdd` applied — the value
   may become an href, so the scheme is constrained, after normalization, before storage. Disconfirming
   @security tests cover the tab/newline/leading-control obfuscations and the genuine colon-handle it must still
   accept.

4. **The record-level "How we verify" block is modelled and paired, with a soft nudge.** The draft carries a
   `howWeVerify` string. It is prose, not save-blocking (a draft may be incomplete); `isHowWeVerifyProvided` is
   a soft readiness signal, and the component shows a nudge to add it **once there is at least one channel**
   (1.1.7 pairs the channels with the disclosure). Keeping it non-blocking avoids trapping an admin who is
   mid-edit while still steering toward the public pairing.

5. **The UI is honest.** A clean save shows "Changes validated — not saved yet"; the form uses `noValidate` so
   the **service** owns validation and its plain-language messages.

6. **No shared fact/opinion marker here.** Channels are not fact/opinion claims, so this editor does not touch
   `FactOrOpinion` at all — no import, no re-export (consistent with the one-owner rule, which only concerns
   editors that DO use the marker).

## Consequences

**Good:** the last of the §1.1 public sections to need an editor (1.1.7) now has full CRUD; the verified-gate
and the how-we-verify pairing are encoded and tested, so an unconfirmed page cannot be published as official;
the handle/URL scheme guard is proven against `javascript:`/`data:`/`ftp:` while still accepting real handles;
the surface is proven end-to-end (browser pass: add a channel, blocked on handle + unverified, fill URL +
verify → "Ready to publish", the how-we-verify nudge appears and clears, a `javascript:` handle is rejected on
save, honest notice on a clean save). Unit + component suites green (23 new tests).

**Costs / trade-offs:** the editor cannot persist yet, and it starts empty because the list projection does not
carry the record's channels or how-we-verify block (the full set loads in Phase 2) — accepted, as a fake save
or invented data is worse. The `how_we_verify` block is captured as plain prose; a later iteration could tie it
to the central Sources registry, but §4.8 describes it as a record-level content block, so prose is faithful
now. The handle/URL guard is a pragmatic scheme check, not a full per-platform handle validator (e.g. it does
not verify an `@handle` exists on X) — that is a Phase-2 / verification-workflow concern, and the `verified`
flag plus how-we-verify block carry the real-world confirmation.

**Alternatives rejected:** (a) require a per-channel dated source for parity with the claim editors —
contradicts the §2 schema, which gives channels none, and duplicates the verified/how-we-verify mechanism the
spec actually defines; (b) let an unverified channel publish (treat verified as cosmetic) — publishes unearned
trust, the opposite of the platform's purpose; (c) make `how_we_verify` a hard save-blocking field — traps an
admin mid-edit and is stricter than "prose content block" warrants; a soft nudge is enough; (d) accept any
non-website handle verbatim (no scheme guard) — leaves a `javascript:`/`data:` value to reach a rendered link
in Phase 2; (e) put the rules in the component — buries testable domain logic in the view.
