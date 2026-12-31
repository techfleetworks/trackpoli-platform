// TP2-12 load test — Phase 2 record framework (NFR2-P1…P3). ADR-0076.
//
// Encodes the per-operation p95 latency budgets from the Phase 2 acceptance criteria as k6 thresholds,
// so "does Phase 2 meet its performance NFRs?" is a single re-runnable command once staging + seed exist:
//
//   k6 run -e BASE_URL=https://staging.example/admin -e ADMIN_TOKEN=... k6/records-load.js
//
// It is NOT wired into CI (needs a seeded backend that does not exist yet — see the Phase 2 remediation
// plan, gate 3, on the docs/phase-2-source-of-truth branch). The routes below are the DOCUMENTED admin
// API shape; each is a
// TODO to confirm against the real handler when TP2-01…11 land. The budgets and the measurement shape are
// the durable part — they come straight from the ticket acceptance rows, not from a running system.
//
// Seed target (TP2-12 scope): 5,000 Parties, 5,000 Sources, 20,000 citations; capacity headroom to
// 50,000 citations + 500,000 history rows. Point this at a stack seeded to that size.

import http from "k6/http";
import { check, sleep } from "k6";
import { Trend } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000/admin";
const ADMIN_TOKEN = __ENV.ADMIN_TOKEN || "";
const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || "1m";

// One trend per operation so each budget is reported and gated independently.
const tList = new Trend("op_list", true);
const tDetail = new Trend("op_detail", true);
const tSave = new Trend("op_save", true);
const tSubmit = new Trend("op_submit", true);
const tVerify = new Trend("op_verify", true);
const tUnpublish = new Trend("op_unpublish", true);
const tPublish = new Trend("op_publish", true);

export const options = {
  scenarios: {
    records: { executor: "constant-vus", vus: VUS, duration: DURATION },
  },
  // NFR2-P1…P3: list/detail ≤1s p95 @ 5,000 rows; save/submit/verify/unpublish ≤1s p95; publish ≤2s p95.
  // (Budgets traced to the TP2-02/03/07/08 acceptance rows in the Phase 2 ticket spec, on the
  // docs/phase-2-source-of-truth branch.)
  thresholds: {
    op_list: ["p(95)<1000"],
    op_detail: ["p(95)<1000"],
    op_save: ["p(95)<1000"],
    op_submit: ["p(95)<1000"],
    op_verify: ["p(95)<1000"],
    op_unpublish: ["p(95)<1000"],
    op_publish: ["p(95)<2000"],
    http_req_failed: ["rate<0.01"],
  },
};

function authParams(tag) {
  const headers = { "Content-Type": "application/json" };
  if (ADMIN_TOKEN) headers["Authorization"] = `Bearer ${ADMIN_TOKEN}`;
  return { headers, tags: { op: tag } };
}

// TODO(TP2-01…11): confirm each path against the real admin route/handler when it lands.
const ROUTES = {
  list: `${BASE_URL}/api/records?type=party&page=1&pageSize=50`,
  detail: (id) => `${BASE_URL}/api/records/${id}`,
  save: (id) => `${BASE_URL}/api/records/${id}/save`,
  submit: (id) => `${BASE_URL}/api/records/${id}/submit`,
  verify: (id) => `${BASE_URL}/api/records/${id}/verify`,
  publish: (id) => `${BASE_URL}/api/records/${id}/publish`,
  unpublish: (id) => `${BASE_URL}/api/records/${id}/unpublish`,
};

export default function () {
  // Read path — list then a detail. These run against the 5,000-row seed.
  const list = http.get(ROUTES.list, authParams("list"));
  tList.add(list.timings.duration);
  check(list, { "list ok": (r) => r.status === 200 });

  // A record id to exercise the write path. TODO: parse a real id from the list payload once the shape is known.
  const id = (list.json && list.json("items.0.id")) || "SEED_RECORD_ID";

  const detail = http.get(ROUTES.detail(id), authParams("detail"));
  tDetail.add(detail.timings.duration);
  check(detail, { "detail ok": (r) => r.status === 200 });

  // Write path — the full lifecycle, each timed against its budget. Bodies are placeholders (TODO: real
  // payloads + the optimistic-lock version) to be filled when the handlers exist.
  const save = http.post(ROUTES.save(id), "{}", authParams("save"));
  tSave.add(save.timings.duration);

  const submit = http.post(ROUTES.submit(id), "{}", authParams("submit"));
  tSubmit.add(submit.timings.duration);

  const verify = http.post(ROUTES.verify(id), "{}", authParams("verify"));
  tVerify.add(verify.timings.duration);

  const publish = http.post(ROUTES.publish(id), "{}", authParams("publish"));
  tPublish.add(publish.timings.duration);

  const unpublish = http.post(ROUTES.unpublish(id), "{}", authParams("unpublish"));
  tUnpublish.add(unpublish.timings.duration);

  sleep(1);
}
