# k6 load tests (TP2-12, NFR2-P1…P3)

Load tests for the Phase 2 record framework. [k6](https://k6.io/) is a free, open-source load-test
tool; scripts are plain JS. See ADR-0076 for why this harness is prepared ahead of staging.

## Status

**Not wired into CI.** These need a backend seeded to the TP2-12 scale (5,000 Parties, 5,000 Sources,
20,000 citations; headroom to 50,000 citations + 500,000 history rows) that does not exist yet — the
Phase 2 record-framework SQL is not in the repo (see the Phase 2 remediation plan, §0 gate 3, on the
`docs/phase-2-source-of-truth` branch). Run them by hand against a seeded local full-stack stack or
staging once it exists.

## Run

```bash
k6 run -e BASE_URL=https://staging.example/admin -e ADMIN_TOKEN=<token> k6/records-load.js
```

Env vars: `BASE_URL` (admin base, default `http://localhost:3000/admin`), `ADMIN_TOKEN` (bearer),
`VUS` (default 10), `DURATION` (default `1m`).

## What it asserts

Per-operation p95 budgets, each a k6 threshold (the run fails if a budget is missed):

| Operation | p95 budget | Source |
|---|---|---|
| list (50-row page @ 5,000) | ≤ 1 s | TP2-02 acceptance |
| detail | ≤ 1 s | TP2-03 acceptance |
| save | ≤ 1 s | TP2-03 acceptance |
| submit | ≤ 1 s | TP2-07 acceptance |
| verify | ≤ 1 s | TP2-07 acceptance |
| unpublish | ≤ 1 s | TP2-08 acceptance |
| publish | ≤ 2 s | TP2-08 acceptance |
| error rate (`http_req_failed`) | < 1 % | NFR2 reliability |

The canonical NFR table is the Phase 2 ticket spec (NFR2-P1…P3, on the `docs/phase-2-source-of-truth`
branch); the numbers above are the per-operation budgets from the ticket acceptance rows. Record the
measured p95s into `docs/nfr-results.md` (Phase 2 section) per TP2-12.

## TODO before first real run

- Confirm each route in `records-load.js` against the real admin handler (TP2-01…11).
- Replace the placeholder record id / request bodies with a real id parsed from the list payload and
  real save/submit payloads incl. the optimistic-lock version.
