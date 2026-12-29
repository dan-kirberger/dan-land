import "server-only";
import { IntegrationError } from "@/lib/integrations/http";
import type { WeatherCoords } from "./parse";

const TIMEOUT_MS = 6000;
const zipCache = new Map<string, WeatherCoords>();

function userAgent(): string {
  return (
    process.env.WEATHER_USER_AGENT?.trim() ||
    "(dan-land, https://github.com/dan-kirberger/dan-land)"
  );
}

function roundCoord(n: number): number {
  return Math.round(n * 10000) / 10000;
}

interface ZippopotamResponse {
  places?: Array<{
    latitude?: string;
    longitude?: string;
  }>;
}

interface NominatimResult {
  lat?: string;
  lon?: string;
}

async function lookupZippopotam(zip: string): Promise<WeatherCoords | "not-found" | null> {
  try {
    const res = await fetch(`https://api.zippopotam.us/us/${zip}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Accept: "application/json",
        "User-Agent": userAgent(),
      },
    });
    if (res.status === 404) return "not-found";
    if (!res.ok) return null;
    const data = (await res.json()) as ZippopotamResponse;
    const place = data.places?.[0];
    const lat = Number(place?.latitude);
    const lon = Number(place?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat: roundCoord(lat), lon: roundCoord(lon) };
  } catch {
    return null;
  }
}

async function lookupNominatim(zip: string): Promise<WeatherCoords | "not-found" | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(zip)}&country=US&format=json&limit=1`;
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        Accept: "application/json",
        "User-Agent": userAgent(),
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimResult[];
    if (!Array.isArray(data) || data.length === 0) return "not-found";
    const lat = Number(data[0]?.lat);
    const lon = Number(data[0]?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return { lat: roundCoord(lat), lon: roundCoord(lon) };
  } catch {
    return null;
  }
}

/**
 * Resolves a 5-digit US ZIP code to NWS-ready coordinates.
 * Cached in memory so an env-var ZIP only looks up once per container run;
 * saved Settings store the resolved coordinates directly in settings.json.
 */
export async function lookupUsZip(zip: string): Promise<WeatherCoords> {
  const cached = zipCache.get(zip);
  if (cached) return cached;

  const primary = await lookupZippopotam(zip);
  if (primary && primary !== "not-found") {
    zipCache.set(zip, primary);
    return primary;
  }

  const fallback = await lookupNominatim(zip);
  if (fallback && fallback !== "not-found") {
    zipCache.set(zip, fallback);
    return fallback;
  }

  if (primary === "not-found" || fallback === "not-found") {
    throw new IntegrationError(
      "ZIP not found",
      `Couldn't find US ZIP code ${zip}. Check the 5 digits, or enter latitude, longitude instead.`,
    );
  }

  throw new IntegrationError(
    "ZIP lookup failed",
    "Couldn't look up that ZIP code right now. Try again, or enter latitude, longitude instead.",
  );
}
