"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ServiceStatus, StatusResponse } from "@/lib/integrations/types";

const POLL_MS = 30_000;

/** Polls /api/status while the tab is visible. `services` is null until the first reply. */
export function useLiveStatus() {
  const [services, setServices] = useState<ServiceStatus[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  /** dan-land itself stopped answering */
  const [lost, setLost] = useState(false);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as StatusResponse;
      if (request !== latest.current) return;
      setServices(body.services);
      setCheckedAt(new Date());
      setLost(false);
    } catch {
      if (request === latest.current) setLost(true);
    }
  }, []);

  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const first = setTimeout(poll, 0);
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [refresh]);

  return { services, checkedAt, lost, refresh };
}
