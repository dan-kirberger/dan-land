import "server-only";
import { asIntegrationError } from "@/lib/integrations/http";
import { lookupUsZip } from "@/lib/integrations/weather/geocode";
import {
  formatCoordinates,
  parseWeatherLocationInput,
} from "@/lib/integrations/weather/parse";
import { ConfigStoreError, readConfig, type StoredWeather } from "./store";

export type WeatherConfig =
  | { lat: number; lon: number; zip?: string; label?: string }
  | { zip: string; lat?: undefined; lon?: undefined; label?: string };

export interface ResolvedWeatherConfig {
  lat: number;
  lon: number;
  zip?: string;
  label?: string;
}

export interface WeatherSettings {
  envManaged: boolean;
  /** Saved ZIP code or formatted coordinates; empty when not configured */
  location: string;
  label: string;
  /** True when WEATHER_LOCATION env var is set but invalid */
  invalidEnv: boolean;
}

function envWeather(): { raw: string; label?: string } | null {
  const raw = process.env.WEATHER_LOCATION?.trim() ?? "";
  const label = process.env.WEATHER_LABEL?.trim().slice(0, 80) || undefined;
  return raw || label ? { raw, label } : null;
}

function readSavedWeather(): StoredWeather | undefined {
  try {
    return readConfig().weather;
  } catch (err) {
    if (!(err instanceof ConfigStoreError)) throw err;
    console.error(`[config] ${err.message}`);
    return undefined;
  }
}

/** Configured NWS location, or null when weather isn't configured (or env is invalid). */
export function weatherConfig(): WeatherConfig | null {
  const env = envWeather();
  if (env) {
    const parsed = parseWeatherLocationInput(env.raw);
    if (!parsed) return null;
    if (parsed.kind === "zip") {
      return { zip: parsed.zip, ...(env.label ? { label: env.label } : {}) };
    }
    return {
      lat: parsed.lat,
      lon: parsed.lon,
      ...(env.label ? { label: env.label } : {}),
    };
  }
  const saved = readSavedWeather();
  return saved ? { ...saved } : null;
}

export const isWeatherEnvManaged = () => envWeather() !== null;

/** Non-null when WEATHER_LOCATION / WEATHER_LABEL env vars are set but invalid. */
export function weatherEnvProblem(): string | null {
  const env = envWeather();
  if (!env) return null;
  if (!env.raw) return "WEATHER_LOCATION isn't set.";
  if (!parseWeatherLocationInput(env.raw)) {
    return "WEATHER_LOCATION must be a 5-digit US ZIP code (e.g. 64106) or latitude,longitude (e.g. 39.0997,-94.5786).";
  }
  return null;
}

export function weatherSettings(): WeatherSettings {
  const env = envWeather();
  if (env) {
    const parsed = parseWeatherLocationInput(env.raw);
    const display = !parsed
      ? env.raw
      : parsed.kind === "zip"
        ? parsed.zip
        : formatCoordinates(parsed);
    return {
      envManaged: true,
      location: display,
      label: env.label ?? "",
      invalidEnv: !parsed,
    };
  }
  const saved = readSavedWeather();
  return {
    envManaged: false,
    location: saved ? (saved.zip ?? formatCoordinates(saved)) : "",
    label: saved?.label ?? "",
    invalidEnv: false,
  };
}

/**
 * Turns Settings form input (US ZIP code or lat, lon) into concrete NWS
 * coordinates ready to test and persist in settings.json.
 */
export async function resolveWeatherDraft(draft: {
  location: string;
  label: string;
}): Promise<ResolvedWeatherConfig | { error: string }> {
  const parsed = parseWeatherLocationInput(draft.location);
  if (!parsed) {
    return {
      error:
        "Enter a 5-digit US ZIP code (e.g. 64106) or latitude, longitude (e.g. 39.0997, -94.5786).",
    };
  }
  const label = draft.label.trim().slice(0, 80) || undefined;
  if (parsed.kind === "coords") {
    return {
      lat: parsed.lat,
      lon: parsed.lon,
      ...(label ? { label } : {}),
    };
  }

  try {
    const coords = await lookupUsZip(parsed.zip);
    return {
      lat: coords.lat,
      lon: coords.lon,
      zip: parsed.zip,
      ...(label ? { label } : {}),
    };
  } catch (err) {
    return { error: asIntegrationError(err).message };
  }
}
