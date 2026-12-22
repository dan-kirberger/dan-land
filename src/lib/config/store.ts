import "server-only";
import fs from "node:fs";
import path from "node:path";
import {
  SERVICE_IDS,
  usesApiKey,
  type ServiceId,
} from "@/lib/integrations/services";

// Settings saved from the UI: one JSON file, plaintext, readable only by the
// app's user (same approach as Radarr/Sonarr's config.xml). Encrypting it would
// mean keeping the decryption key next to it, which protects nothing.

export interface StoredService {
  url: string;
  apiKey: string;
}

export interface StoredConfig {
  services: Partial<Record<ServiceId, StoredService>>;
  /** Address the browser should open, when it differs from the internal URL */
  links: Partial<Record<ServiceId, string>>;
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
      const link = parsed.links?.[id];
      if (link) config.links[id] = String(link);
    }
    return config;
  } catch {
    throw new ConfigStoreError("The settings file is damaged (invalid JSON).");
  }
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
