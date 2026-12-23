// Server-only fetchers for Workhorse, the shared GPU worker.
// GET /health is read-only and requires no token.

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import { asUnreachable, fetchJson, wrongApp } from "../http";
import type {
  WorkhorseHealth,
  WorkhorseState,
  WorkhorseStatus,
} from "./types";

const STATES: Record<string, WorkhorseState> = {
  idle: "idle",
  working: "working",
  paused: "paused",
  gaming: "gaming",
  sharing: "sharing",
};

function finite(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

async function fetchHealth(c: ServiceConfig): Promise<WorkhorseHealth> {
  const raw = await fetchJson<Partial<WorkhorseHealth>>(`${c.baseUrl}/health`);
  if (
    typeof raw.state !== "string" ||
    !raw.load ||
    typeof raw.load !== "object" ||
    !Array.isArray(raw.capabilities)
  ) {
    throw wrongApp();
  }
  return raw as WorkhorseHealth;
}

export async function probeWorkhorse(
  c: ServiceConfig,
): Promise<string | undefined> {
  return (await fetchHealth(c)).version;
}

function toStatus(health: WorkhorseHealth): WorkhorseStatus {
  const { load } = health;
  const gpuUtil = finite(load.gpu_util);
  const vramUsedGb = finite(load.vram_used_gb);
  const vramTotalGb = finite(load.vram_total_gb);
  const vramOursGb = finite(load.vram_ours_gb);
  const runningSeconds = finite(load.running_s);

  return {
    ok: Boolean(health.ok),
    state: STATES[health.state] ?? "idle",
    gpuName: health.gpu?.trim() || undefined,
    gpuUtil:
      gpuUtil !== undefined
        ? Math.max(0, Math.min(100, Math.round(gpuUtil)))
        : undefined,
    vramUsedGb,
    vramTotalGb,
    vramOursGb,
    game: health.game?.trim() || undefined,
    pausedReason: health.paused?.reason?.trim() || undefined,
    runningTask: load.running?.trim() || undefined,
    runningSeconds:
      runningSeconds !== undefined ? Math.max(0, Math.round(runningSeconds)) : undefined,
    queued: Math.max(0, Math.trunc(finite(load.queued) ?? 0)),
    done: Math.max(0, Math.trunc(finite(load.done) ?? 0)),
    loadedModels: Array.isArray(health.loaded)
      ? health.loaded.filter((m): m is string => typeof m === "string" && m.length > 0)
      : [],
    agentOffline: !health.agent?.fresh,
  };
}

export async function getWorkhorseStatus(): Promise<
  IntegrationResult<WorkhorseStatus>
> {
  const c = serviceConfig("workhorse");
  if (!c) return { status: "disabled" };
  try {
    return { status: "ok", data: toStatus(await fetchHealth(c)) };
  } catch (err) {
    return asUnreachable(err);
  }
}
