"use client";

import * as React from "react";

import { apiFetch } from "@/lib/apiFetch";
import type { AdminPartyRow } from "@/services/parties/adminPartyTypes";

// Client data hook for the admin Party Directory (Epic 1.5). Loads the rows from the GET route and exposes
// the loading / ready / error states the directory shows (Figma P27 loading, P29 error, P26 empty). Mirrors
// `useAdmins`: state is set only after the fetch resolves, and `reload()` re-fetches for the error-state
// retry. The rows are the whole set; live search / filter / sort runs client-side via `filterAdminParties`.

type ListResponse =
  | { outcome: "ok"; parties: AdminPartyRow[] }
  | { outcome: "unauthenticated" | "error" };

export type AdminPartiesStatus = "loading" | "ready" | "error";

export function useAdminParties() {
  const [parties, setParties] = React.useState<AdminPartyRow[] | null>(null);
  const [status, setStatus] = React.useState<AdminPartiesStatus>("loading");

  const fetchList = React.useCallback(async (): Promise<AdminPartiesStatus> => {
    try {
      const res = await apiFetch<ListResponse>("/admin/api/parties/list");
      if (res.outcome === "ok") {
        setParties(res.parties);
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
    setStatus(await fetchList());
  }, [fetchList]);

  React.useEffect(() => {
    let active = true;
    void (async () => {
      const next = await fetchList();
      if (active) setStatus(next);
    })();
    return () => {
      active = false;
    };
  }, [fetchList]);

  return { parties, status, reload };
}
