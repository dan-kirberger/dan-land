// Server-only House Watcher fetchers.

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import { asUnreachable, fetchJson, wrongApp } from "../http";

/** Where House Watcher's device states come from */
export type HouseDevices = "demo" | "live" | "offline";

interface RawInfo {
  version?: string;
  /** `detail` is left out on purpose: it can contain Home Assistant's URL */
  hub?: { kind: string; ok: boolean };
}

async function getHub(c: ServiceConfig) {
  const { version, hub } = await fetchJson<RawInfo>(`${c.baseUrl}/api/info`);
  if (!hub) throw wrongApp();
  return { version, hub };
}

export async function probeHouseWatcher(
  c: ServiceConfig,
): Promise<string | undefined> {
  return (await getHub(c)).version;
}

export async function getHouseDevices(): Promise<
  IntegrationResult<HouseDevices>
> {
  const c = serviceConfig("housewatcher");
  if (!c) return { status: "disabled" };
  try {
    const { hub } = await getHub(c);
    return {
      status: "ok",
      data: hub.kind === "mock" ? "demo" : hub.ok ? "live" : "offline",
    };
  } catch (err) {
    return asUnreachable(err);
  }
}
