import "server-only";
import {
  missingEnvVar,
  serviceConfig,
  type ServiceConfig,
} from "@/lib/config/services";
import {
  weatherConfig,
  weatherEnvProblem,
  type WeatherConfig,
} from "@/lib/config/weather";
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
import { probeWeather } from "./weather/client";
import { probeWorkhorse } from "./workhorse/client";
import type { CheckResult, ServiceStatus, StatusId } from "./types";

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

export async function checkWeather(config: WeatherConfig): Promise<CheckResult> {
  const started = performance.now();
  try {
    const place = await probeWeather(config);
    return {
      ok: true,
      version: place && String(place).slice(0, 40),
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
const WEATHER_STATUS_CACHE_MS = 60_000;
const cache = new Map<
  StatusId,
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

function cachedWeatherCheck(config: WeatherConfig) {
  const key =
    config.lat !== undefined && config.lon !== undefined
      ? `${config.lat.toFixed(4)},${config.lon.toFixed(4)}`
      : `zip:${config.zip}`;
  const hit = cache.get("weather");
  if (hit && hit.key === key && Date.now() - hit.at < WEATHER_STATUS_CACHE_MS) {
    return hit.result;
  }
  const result = checkWeather(config);
  cache.set("weather", { key, at: Date.now(), result });
  return result;
}

/** Live status of everything that is configured (or half configured). */
export async function allStatuses(): Promise<ServiceStatus[]> {
  const serviceStatuses = await Promise.all(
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

  const weatherProblem = weatherEnvProblem();
  const weather = weatherConfig();
  const weatherStatus: ServiceStatus | null = weatherProblem
    ? {
        id: "weather",
        name: "Weather",
        check: { ok: false, label: "invalid", message: weatherProblem },
      }
    : weather
      ? {
          id: "weather",
          name: "Weather",
          check: await cachedWeatherCheck(weather),
        }
      : null;

  return [
    ...(weatherStatus ? [weatherStatus] : []),
    ...serviceStatuses.filter((s) => s !== null),
  ];
}
