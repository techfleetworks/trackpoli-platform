"use client";

import * as React from "react";

import { apiFetch } from "@/lib/apiFetch";
import type { CorrectionQueueRow } from "@/services/parties/correctionsQueue";

// Client data hook for the cross-party corrections queue (Epic 1.5, ADR-0052). Loads the rows from the GET
// route and exposes the loading / ready / error states the queue shows. Mirrors `useAdminParties`: state is
// set only after the fetch resolves, and `reload()` re-fetches for the error-state retry.

type QueueResponse =
  | { outcome: "ok"; rows: CorrectionQueueRow[] }
  | { outcome: "unauthenticated" | "error" };

export type CorrectionsQueueStatus = "loading" | "ready" | "error";

export function useCorrectionsQueue() {
  const [rows, setRows] = React.useState<CorrectionQueueRow[] | null>(null);
  const [status, setStatus] = React.useState<CorrectionsQueueStatus>("loading");

  const fetchQueue = React.useCallback(async (): Promise<CorrectionsQueueStatus> => {
    try {
      const res = await apiFetch<QueueResponse>("/admin/api/parties/corrections");
      if (res.outcome === "ok") {
        setRows(res.rows);
        return "ready";
      }
      return "error";
    } catch {
      // apiFetch already reported the transport/HTTP failure.
      return "error";
    }
  }, []);

  const reload = React.useCallback(async () => {
    setStatus("loading");
    setStatus(await fetchQueue());
  }, [fetchQueue]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      const next = await fetchQueue();
      if (active) setStatus(next);
    })();
    return () => {
      active = false;
    };
  }, [fetchQueue]);

  return { rows, status, reload };
}
