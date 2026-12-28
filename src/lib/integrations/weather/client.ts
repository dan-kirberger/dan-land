import "server-only";
import { weatherConfig, type WeatherConfig } from "@/lib/config/weather";
import { IntegrationError, asUnreachable } from "@/lib/integrations/http";
import type { IntegrationResult } from "@/lib/integrations/types";
import { lookupUsZip } from "./geocode";
import {
  buildWeatherForecast,
  type NwsAlertsResponse,
  type NwsForecastResponse,
  type NwsObservationResponse,
  type NwsPointsResponse,
  type NwsStationsResponse,
  type WeatherCoords,
} from "./parse";
import type { WeatherForecast, WeatherLocation } from "./types";

const NWS_BASE = "https://api.weather.gov";
const TIMEOUT_MS = 8000;
const POINTS_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const FORECAST_TTL_MS = 5 * 60 * 1000; // 5 minutes

function userAgent(): string {
  return (
    process.env.WEATHER_USER_AGENT?.trim() ||
    "(dan-land, https://github.com/dan-kirberger/dan-land)"
  );
}

interface ResolvedPoint {
  forecastUrl: string;
  hourlyUrl: string;
  stationsUrl: string;
  city?: string;
  state?: string;
  timeZone?: string;
  office?: string;
  stationIds: Array<{ id: string; name?: string }>;
}

const pointCache = new Map<string, { at: number; data: ResolvedPoint }>();
const forecastCache = new Map<
  string,
  { at: number; promise: Promise<WeatherForecast> }
>();

function coordsKey(coords: WeatherCoords): string {
  return `${coords.lat.toFixed(4)},${coords.lon.toFixed(4)}`;
}

function configCacheKey(config: WeatherConfig): string {
  const loc =
    config.lat !== undefined && config.lon !== undefined
      ? coordsKey({ lat: config.lat, lon: config.lon })
      : `zip:${config.zip}`;
  return `${loc}\n${config.label ?? ""}`;
}

async function resolveCoords(config: WeatherConfig): Promise<WeatherCoords> {
  if (config.lat !== undefined && config.lon !== undefined) {
    return { lat: config.lat, lon: config.lon };
  }
  return lookupUsZip(config.zip);
}

async function fetchNws<T>(url: string): Promise<T> {
  let res: Response;
  let body: string;
  try {
    res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Accept: "application/geo+json",
        "User-Agent": userAgent(),
      },
    });
    body = await res.text();
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new IntegrationError(
        "timed out",
        "The National Weather Service didn't answer in time.",
      );
    }
    throw new IntegrationError(
      "connection failed",
      "Couldn't reach api.weather.gov. Check that the server has internet access.",
    );
  }

  if (res.status === 404) {
    throw new IntegrationError(
      "outside NWS area",
      "NWS has no forecast for those coordinates. NWS covers US states and territories.",
    );
  }
  if (res.status === 403) {
    throw new IntegrationError(
      "blocked by NWS",
      "api.weather.gov rejected the request. Check WEATHER_USER_AGENT if customized.",
    );
  }
  if (res.status === 429) {
    throw new IntegrationError(
      "rate limited",
      "api.weather.gov rate-limited the request. Try again shortly.",
    );
  }
  if (!res.ok) {
    throw new IntegrationError(
      `HTTP ${res.status}`,
      `National Weather Service answered with an error (HTTP ${res.status}).`,
    );
  }

  try {
    return JSON.parse(body) as T;
  } catch {
    throw new IntegrationError(
      "unexpected reply",
      "National Weather Service returned an unexpected response.",
    );
  }
}

async function resolvePoint(
  coords: WeatherCoords,
  bypassCache = false,
): Promise<ResolvedPoint> {
  const key = coordsKey(coords);
  if (!bypassCache) {
    const hit = pointCache.get(key);
    if (hit && Date.now() - hit.at < POINTS_TTL_MS) return hit.data;
  }

  const points = await fetchNws<NwsPointsResponse>(`${NWS_BASE}/points/${key}`);
  const props = points.properties;
  if (!props?.forecast || !props?.forecastHourly || !props?.observationStations) {
    throw new IntegrationError(
      "unexpected reply",
      "National Weather Service returned incomplete point data for those coordinates.",
    );
  }

  const stationIds: Array<{ id: string; name?: string }> = [];
  try {
    const stations = await fetchNws<NwsStationsResponse>(
      `${props.observationStations}?limit=3`,
    );
    for (const f of stations.features ?? []) {
      const id = f.properties?.stationIdentifier?.trim();
      if (id) stationIds.push({ id, name: f.properties?.name?.trim() });
    }
  } catch {
    // Forecast still works even if the station list lookup fails
  }

  const data: ResolvedPoint = {
    forecastUrl: props.forecast,
    hourlyUrl: props.forecastHourly,
    stationsUrl: props.observationStations,
    city: props.relativeLocation?.properties?.city?.trim() || undefined,
    state: props.relativeLocation?.properties?.state?.trim() || undefined,
    timeZone: props.timeZone?.trim() || undefined,
    office: props.gridId?.trim() || undefined,
    stationIds,
  };

  pointCache.set(key, { at: Date.now(), data });
  return data;
}

async function fetchLatestObservation(
  stations: Array<{ id: string; name?: string }>,
): Promise<{
  observation: NwsObservationResponse | null;
  station?: { id: string; name?: string };
}> {
  for (const station of stations.slice(0, 2)) {
    try {
      const obs = await fetchNws<NwsObservationResponse>(
        `${NWS_BASE}/stations/${encodeURIComponent(station.id)}/observations/latest`,
      );
      // Prefer a station that actually reports a temperature
      if (typeof obs.properties?.temperature?.value === "number") {
        return { observation: obs, station };
      }
      if (station === stations[stations.length - 1] || stations.length === 1) {
        return { observation: obs, station };
      }
    } catch {
      // Try next nearby station
    }
  }
  return { observation: null };
}

async function fetchForecastFresh(
  config: WeatherConfig,
): Promise<WeatherForecast> {
  const coords = await resolveCoords(config);
  const key = coordsKey(coords);
  const point = await resolvePoint(coords);

  const [forecast, hourly, obsResult, alerts] = await Promise.all([
    fetchNws<NwsForecastResponse>(point.forecastUrl),
    fetchNws<NwsForecastResponse>(point.hourlyUrl),
    fetchLatestObservation(point.stationIds),
    fetchNws<NwsAlertsResponse>(`${NWS_BASE}/alerts/active?point=${key}`).catch(
      () => null,
    ),
  ]);

  const fallbackName =
    [point.city, point.state].filter(Boolean).join(", ") || "Local Weather";

  const location: WeatherLocation = {
    name: config.label || fallbackName,
    city: point.city,
    state: point.state,
    timeZone: point.timeZone,
    stationId: obsResult.station?.id ?? point.stationIds[0]?.id,
    stationName: obsResult.station?.name ?? point.stationIds[0]?.name,
    office: point.office,
  };

  return buildWeatherForecast({
    location,
    observation: obsResult.observation,
    forecast,
    hourly,
    alerts,
    now: new Date(),
  });
}

/**
 * Fetches the full NWS forecast (current, 24h hourly, 7-day, active alerts),
 * cached briefly server-side so frequent dashboard / TV refreshes don't hammer
 * api.weather.gov.
 */
export async function getWeatherForecast(
  options: { bypassCache?: boolean } = {},
): Promise<IntegrationResult<WeatherForecast>> {
  const config = weatherConfig();
  if (!config) return { status: "disabled" };

  const cacheKey = configCacheKey(config);
  const hit = forecastCache.get(cacheKey);
  if (!options.bypassCache && hit && Date.now() - hit.at < FORECAST_TTL_MS) {
    try {
      return { status: "ok", data: await hit.promise };
    } catch (err) {
      forecastCache.delete(cacheKey);
      return asUnreachable(err);
    }
  }

  const promise = fetchForecastFresh(config);
  forecastCache.set(cacheKey, { at: Date.now(), promise });

  try {
    return { status: "ok", data: await promise };
  } catch (err) {
    forecastCache.delete(cacheKey);
    return asUnreachable(err);
  }
}

/** Verifies location against NWS /points and returns resolved place info. */
export async function probeWeather(
  config: WeatherConfig,
): Promise<string | undefined> {
  const coords = await resolveCoords(config);
  const point = await resolvePoint(coords, true);
  const place = [point.city, point.state].filter(Boolean).join(", ");
  if (place && point.office) return `${place} (${point.office})`;
  return place || point.office;
}

/** Clears cached NWS responses (used after saving new coordinates in Settings). */
export function clearWeatherCache(): void {
  forecastCache.clear();
}
