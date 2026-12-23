import "server-only";
import {
  SERVICES,
  usesApiKey,
  type ServiceId,
} from "@/lib/integrations/services";
import type { ServiceWebLinks } from "@/lib/dashboard/links";
import { ConfigStoreError, readConfig, type StoredConfig } from "./store";

export interface ServiceConfig {
  baseUrl: string;
  /** Empty for services that don't use one */
  apiKey: string;
}

const trimSlashes = (url: string) => url.trim().replace(/\/+$/, "");

/**
 * `<ID>_URL` / `<ID>_API_KEY`. If either is set, env vars own the whole service:
 * mixing an env URL with a saved key could send the key to the wrong place.
 * `apiKey` is undefined when it's missing, and "" when the service has none.
 */
function envConfig(id: ServiceId): Partial<ServiceConfig> | null {
  const prefix = id.toUpperCase();
  const rawUrl = trimSlashes(process.env[`${prefix}_URL`] ?? "");
  const baseUrl = normalizeUrl(rawUrl) ?? (rawUrl || undefined);
  const apiKey = usesApiKey(id)
    ? process.env[`${prefix}_API_KEY`]?.trim() || undefined
    : "";
  return baseUrl || apiKey ? { baseUrl, apiKey } : null;
}

/** The dashboard keeps working on a bad settings file; /settings reports it. */
function readConfigOrEmpty(): StoredConfig {
  try {
    return readConfig();
  } catch (err) {
    if (!(err instanceof ConfigStoreError)) throw err;
    console.error(`[config] ${err.message}`);
    return { services: {}, links: {} };
  }
}

/** URL + key for a service, or null when it isn't (fully) configured. */
export function serviceConfig(id: ServiceId): ServiceConfig | null {
  const env = envConfig(id);
  if (env) {
    return env.baseUrl && env.apiKey !== undefined
      ? { baseUrl: env.baseUrl, apiKey: env.apiKey }
      : null;
  }
  const saved = readConfigOrEmpty().services[id];
  return saved ? { baseUrl: saved.url, apiKey: saved.apiKey } : null;
}

export const isEnvManaged = (id: ServiceId) => envConfig(id) !== null;

/** Which env var is missing when only half the pair is set. */
export function missingEnvVar(id: ServiceId): string | null {
  const env = envConfig(id);
  if (!env) return null;
  if (!env.baseUrl) return `${id.toUpperCase()}_URL`;
  if (env.apiKey === undefined) return `${id.toUpperCase()}_API_KEY`;
  return null;
}

/** Strip API-only path suffixes when falling back to a service's base URL. */
function defaultWebBase(
  id: ServiceId,
  baseUrl: string | undefined,
): string | undefined {
  if (!baseUrl) return undefined;
  if (id === "unraid") {
    return baseUrl.replace(/\/graphql$/i, "");
  }
  return baseUrl;
}

/**
 * Internal (LAN) and external (Tailscale) browser URLs for a card's "open" link.
 * Falls back gracefully when only one address is configured.
 */
export function serviceWebLinks(
  id: ServiceId,
  suffix = "",
): ServiceWebLinks {
  const saved = readConfigOrEmpty().links[id];
  const fallback = defaultWebBase(id, serviceConfig(id)?.baseUrl);
  const internalBase = saved?.internal || fallback || saved?.external;
  const externalBase = saved?.external || saved?.internal || fallback;
  return {
    ...(internalBase ? { internal: `${internalBase}${suffix}` } : {}),
    ...(externalBase ? { external: `${externalBase}${suffix}` } : {}),
  };
}

/** What the settings form may know. The key itself never leaves the server. */
export interface ServiceSettings {
  id: ServiceId;
  envManaged: boolean;
  url: string;
  hasKey: boolean;
  internalLink: string;
  externalLink: string;
}

export function allServiceSettings(): ServiceSettings[] {
  const config = readConfigOrEmpty();
  return SERVICES.map(({ id }) => {
    const env = envConfig(id);
    const saved = config.services[id];
    const links = config.links[id];
    return {
      id,
      envManaged: env !== null,
      url: (env ? env.baseUrl : saved?.url) ?? "",
      hasKey: Boolean(env ? env.apiKey : saved?.apiKey),
      internalLink: links?.internal ?? "",
      externalLink: links?.external ?? "",
    };
  });
}

/** Accepts "radarr:7878" as well as full URLs. Null when unusable. */
export function normalizeUrl(input: string): string | null {
  const text = input.trim();
  if (!text || text.length > 500) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text)
    ? text
    : `http://${text}`;
  if (!URL.canParse(withScheme)) return null;
  const url = new URL(withScheme);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  return trimSlashes(url.origin + url.pathname);
}

/**
 * Turn form input into a usable config. A blank key means "keep the saved one",
 * but only for the same server: otherwise someone could point the URL at a
 * machine they control and have the saved key sent to it.
 */
export function resolveDraft(
  id: ServiceId,
  draft: { url: string; apiKey: string },
): ServiceConfig | { error: string } {
  const baseUrl = normalizeUrl(draft.url);
  if (!baseUrl) {
    return { error: "Enter a valid URL, for example http://192.168.1.10:7878." };
  }

  if (!usesApiKey(id)) return { baseUrl, apiKey: "" };

  const apiKey = draft.apiKey.trim();
  if (apiKey) {
    if (apiKey.length > 500 || !/^[\x21-\x7e]+$/.test(apiKey)) {
      return { error: "That API key contains characters that aren't allowed." };
    }
    return { baseUrl, apiKey };
  }

  const saved = readConfig().services[id];
  if (!saved) return { error: "Enter the API key." };
  if (new URL(saved.url).origin !== new URL(baseUrl).origin) {
    return {
      error:
        "The server address changed, so enter the API key again. Saved keys are only sent to the server they were saved for.",
    };
  }
  return { baseUrl, apiKey: saved.apiKey };
}
