import "server-only";
import fs from "node:fs";
import path from "node:path";
import {
  SERVICE_IDS,
  usesApiKey,
  type ServiceId,
} from "@/lib/integrations/services";
import { isTailscaleHost } from "@/lib/dashboard/links";

// Settings saved from the UI: one JSON file, plaintext, readable only by the
// app's user (same approach as Radarr/Sonarr's config.xml). Encrypting it would
// mean keeping the decryption key next to it, which protects nothing.

export interface StoredService {
  url: string;
  apiKey: string;
}

export interface StoredServiceLinks {
  /** LAN / internal browser URL */
  internal?: string;
  /** Tailscale / external browser URL */
  external?: string;
}

export interface StoredWeather {
  lat: number;
  lon: number;
  zip?: string;
  label?: string;
}

export interface StoredConfig {
  services: Partial<Record<ServiceId, StoredService>>;
  /** Addresses the browser should open, when they differ from the server URL */
  links: Partial<Record<ServiceId, StoredServiceLinks>>;
  /** National Weather Service coordinates and optional display label */
  weather?: StoredWeather;
}

/** A read/write failure with display-ready text. */
export class ConfigStoreError extends Error {}

const configDir = () => process.env.CONFIG_DIR || ".data";
const configFile = () =>
  path.join(/* turbopackIgnore: true */ configDir(), "settings.json");

export function readConfig(): StoredConfig {
  let raw: string;
  try {
    raw = fs.readFileSync(configFile(), "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return { services: {}, links: {} };
    throw new ConfigStoreError(
      `The settings file exists but can't be read (${code}).`,
    );
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredConfig>;
    const config: StoredConfig = { services: {}, links: {} };
    for (const id of SERVICE_IDS) {
      const service = parsed.services?.[id];
      if (
        service &&
        (service.apiKey || !usesApiKey(id)) &&
        URL.canParse(service.url)
      ) {
        config.services[id] = {
          url: String(service.url),
          apiKey: String(service.apiKey ?? ""),
        };
      }
      const link = (parsed.links as Record<string, unknown> | undefined)?.[id];
      const normalizedLinks = parseStoredLinks(link);
      if (normalizedLinks) config.links[id] = normalizedLinks;
    }
    const weather = parseStoredWeather(parsed.weather);
    if (weather) config.weather = weather;
    return config;
  } catch {
    throw new ConfigStoreError("The settings file is damaged (invalid JSON).");
  }
}

/**
 * Supports both the current `{ internal?, external? }` format and the legacy
 * single-string format from earlier settings.json files.
 */
function parseStoredLinks(raw: unknown): StoredServiceLinks | undefined {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed || !URL.canParse(trimmed)) return undefined;
    const host = new URL(trimmed).hostname;
    return isTailscaleHost(host) ? { external: trimmed } : { internal: trimmed };
  }
  if (!raw || typeof raw !== "object") return undefined;
  const record = raw as Record<string, unknown>;
  const internal =
    typeof record.internal === "string" && URL.canParse(record.internal.trim())
      ? record.internal.trim()
      : undefined;
  const external =
    typeof record.external === "string" && URL.canParse(record.external.trim())
      ? record.external.trim()
      : undefined;
  if (!internal && !external) return undefined;
  return {
    ...(internal ? { internal } : {}),
    ...(external ? { external } : {}),
  };
}

function parseStoredWeather(raw: unknown): StoredWeather | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const record = raw as Record<string, unknown>;
  const lat = Number(record.lat);
  const lon = Number(record.lon);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return undefined;
  }
  const zip =
    typeof record.zip === "string" && /^\d{5}$/.test(record.zip.trim())
      ? record.zip.trim()
      : undefined;
  const label =
    typeof record.label === "string" && record.label.trim()
      ? record.label.trim().slice(0, 80)
      : undefined;
  return {
    lat: Math.round(lat * 10000) / 10000,
    lon: Math.round(lon * 10000) / 10000,
    ...(zip ? { zip } : {}),
    ...(label ? { label } : {}),
  };
}

/**
 * Read, change, write. Synchronous throughout, so two saves can't interleave.
 * Throws rather than overwriting a file it couldn't read.
 */
export function updateConfig(change: (config: StoredConfig) => void): void {
  const config = readConfig();
  change(config);

  const file = configFile();
  const temp = `${file}.tmp`;
  try {
    fs.mkdirSync(configDir(), { recursive: true, mode: 0o700 });
    fs.rmSync(temp, { force: true });
    fs.writeFileSync(temp, `${JSON.stringify(config, null, 2)}\n`, {
      mode: 0o600,
    });
    fs.renameSync(temp, file);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    throw new ConfigStoreError(
      `Couldn't write the settings file (${code}). Check that /data is mapped to a writable folder.`,
    );
  }
}
