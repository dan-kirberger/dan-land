import "server-only";
import {
  missingEnvVar,
  serviceConfig,
  type ServiceConfig,
} from "@/lib/config/services";
import { asIntegrationError } from "./http";
import { probeHouseWatcher } from "./housewatcher/client";
import { probeRadarr } from "./radarr/client";
import { probeSabnzbd } from "./sabnzbd/client";
import { probeSeerr } from "./seerr/client";
import { SERVICES, type ServiceId } from "./services";
import { probeSonarr } from "./sonarr/client";
import { probeStudio } from "./studio/client";
import { probeT3Code } from "./t3code/client";
import { probeTautulli } from "./tautulli/client";
import { probeUnraid } from "./unraid/client";
import { probeWorkhorse } from "./workhorse/client";
import type { CheckResult, ServiceStatus } from "./types";

/**
 * Each probe makes an authenticated call (when the service has a key), throws on
 * failure, returns the version.
 */
const PROBES: Record<
  ServiceId,
  (c: ServiceConfig) => Promise<string | undefined>
> = {
  unraid: probeUnraid,
  tautulli: probeTautulli,
  sabnzbd: probeSabnzbd,
  seerr: probeSeerr,
  radarr: probeRadarr,
  sonarr: probeSonarr,
  workhorse: probeWorkhorse,
  studio: probeStudio,
  housewatcher: probeHouseWatcher,
  t3code: probeT3Code,
};

export async function checkService(
  id: ServiceId,
  config: ServiceConfig,
): Promise<CheckResult> {
  const started = performance.now();
  try {
    const version = await PROBES[id](config);
    return {
      ok: true,
      version: version && String(version).slice(0, 40),
      latencyMs: Math.round(performance.now() - started),
    };
  } catch (err) {
    const { label, message } = asIntegrationError(err);
    return { ok: false, label, message };
  }
}

// /api/status is anonymous and polled by every open tab, so share results
// briefly. The config is part of the key: saving new settings skips the cache.
const CACHE_MS = 10_000;
const cache = new Map<
  ServiceId,
  { key: string; at: number; result: Promise<CheckResult> }
>();

function cachedCheck(id: ServiceId, config: ServiceConfig) {
  const key = `${config.baseUrl}\n${config.apiKey}`;
  const hit = cache.get(id);
  if (hit && hit.key === key && Date.now() - hit.at < CACHE_MS) {
    return hit.result;
  }
  const result = checkService(id, config);
  cache.set(id, { key, at: Date.now(), result });
  return result;
}

/** Live status of everything that is configured (or half configured). */
export async function allStatuses(): Promise<ServiceStatus[]> {
  const statuses = await Promise.all(
    SERVICES.map(async ({ id, name }): Promise<ServiceStatus | null> => {
      const missing = missingEnvVar(id);
      if (missing) {
        return {
          id,
          name,
          check: {
            ok: false,
            label: "incomplete",
            message: `${missing} isn't set. Set it, or clear both variables to use the Settings page.`,
          },
        };
      }
      const config = serviceConfig(id);
      return config && { id, name, check: await cachedCheck(id, config) };
    }),
  );
  return statuses.filter((s) => s !== null);
}
