# TP2-12 sign-off prep: Q-2-09 (Legal) and Q-2-03 (deferral)

> Prepared for **Lucy to raise** — not sent by anyone. This is a question *for* counsel, not legal
> advice. TP2-12 go-live needs either Legal's answer **or** the 300-char default accepted in writing by
> a named person (per the ticket). Legal's answer changes **a number** (`limits.ts`), not the design.

## Q-2-09 — How much verbatim source-passage text may TrackPoli store per citation?

### The question (ready to send)

> TrackPoli is a free, public-interest political-accountability platform for Nigeria. For each factual
> claim about a politician, an administrator cites a source (a news article, an official record, a
> manifesto) and may store a short **verbatim passage** from that source as the evidence a reader can
> check against. We want to store enough to make the quote meaningful and verifiable, but no more than
> is defensible.
>
> 1. What length of verbatim passage per citation is defensible for a non-commercial, public-interest
>    accountability use under Nigerian copyright law (fair dealing for news reporting / research /
>    criticism), including quotations from news organisations and from government/official records?
> 2. Should the limit differ by source type — e.g. official/government records (often not
>    copyrightable or more freely usable) vs. copyrighted news articles?
> 3. Is there a per-source or per-record aggregate limit we should also respect, beyond the per-citation
>    length, to avoid reproducing a work in substance across many citations?
> 4. Any attribution or linking requirements we must store/display alongside the passage?

### Context to include

- **Current default:** 300 characters per stored passage (`src/lib/records/limits.ts`, a TP2-05
  artifact — the constant, not yet landed). This is a placeholder pending this answer.
- **Design is unaffected:** the storage, display and citation model are fixed; the answer only sets the
  character cap(s). Changing the number later is a one-line change plus a data check.
- **Linking:** TrackPoli always stores and shows the source URL; the passage is an excerpt for
  verification, not a republication.

### What we need back to close TP2-12

Either (a) counsel's recommended cap(s) — a single number, or per-source-type numbers — **or** (b) a
named person's written acceptance of the 300-char default as the interim limit, with a date.

**Routing:** Lucy sends/raises this (DM per Lucy's working preference, not email). Record the answer in
the Open Questions Log and update `limits.ts` + `docs/nfr-results.md` if the number changes.

---

## Q-2-03 — Deactivated-admin behaviour: dated deferral

TP2-12 requires a BDD scenario for Q-2-03 **or** a dated deferral. **Deferred, 2026-12-21.**

- **Why defer:** Q-2-03 is closed in design (nothing is assigned to one person; any active admin may
  act — Q-2-02). The "may revisit with a BDD scenario" item depends on the review/transition flow
  (TP2-07), which is not built (blocked on the record-framework SQL, remediation §0 gate 3). Writing the
  scenario now would guess the unbuilt flow.
- **Revisit when:** TP2-07 lands. The scenario to add then: *a deactivated admin's in-flight review
  action is refused (not_authorised), and no record is left assigned to them* (tag `@audience:administrator
  @category:permission @security`).
- **Owner/trigger:** fold into TP2-07's BDD set; re-check this deferral at the TP2-12 sign-off.
