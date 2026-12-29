"use server";

import { revalidatePath } from "next/cache";
import { isAdmin, signIn, signOut } from "@/lib/auth/admin";
import {
  isEnvManaged,
  normalizeUrl,
  resolveDraft,
  serviceConfig,
} from "@/lib/config/services";
import {
  isWeatherEnvManaged,
  resolveWeatherDraft,
  weatherConfig,
  weatherEnvProblem,
} from "@/lib/config/weather";
import { ConfigStoreError, updateConfig } from "@/lib/config/store";
import { isServiceId } from "@/lib/integrations/services";
import { checkService, checkWeather } from "@/lib/integrations/status";
import { clearWeatherCache } from "@/lib/integrations/weather/client";
import type { CheckResult } from "@/lib/integrations/types";

// Every action here is reachable by a direct POST: check isAdmin() first and
// treat all arguments as untrusted. Failures are returned, not thrown, because
// Next hides thrown messages in production.

export interface ServiceDraft {
  url: string;
  apiKey: string;
  internalLink: string;
  externalLink: string;
}

export type SettingsResult =
  | { error: string }
  | { saved: boolean; check: CheckResult | null };

const SIGNED_OUT = { error: "You've been signed out. Reload to sign in again." };

export async function signInAction(
  _previous: string | null,
  form: FormData,
): Promise<string | null> {
  return signIn(String(form.get("password") ?? ""));
}

export async function signOutAction(): Promise<void> {
  await signOut();
}

function parseDraft(input: unknown): ServiceDraft {
  const { url, apiKey, internalLink, externalLink } = (input ?? {}) as Record<
    string,
    unknown
  >;
  return {
    url: String(url ?? ""),
    apiKey: String(apiKey ?? ""),
    internalLink: String(internalLink ?? ""),
    externalLink: String(externalLink ?? ""),
  };
}

/** Show expected storage problems in the form; let real bugs surface. */
async function reportStoreErrors(
  run: () => Promise<SettingsResult>,
): Promise<SettingsResult> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof ConfigStoreError) return { error: err.message };
    throw err;
  }
}

export async function testService(
  id: unknown,
  input: unknown,
): Promise<SettingsResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  if (!isServiceId(id)) return { error: "Unknown service." };

  return reportStoreErrors(async () => {
    const config = isEnvManaged(id)
      ? (serviceConfig(id) ?? {
          error: "The URL or API key environment variable is missing.",
        })
      : resolveDraft(id, parseDraft(input));
    if ("error" in config) return config;
    return { saved: false, check: await checkService(id, config) };
  });
}

export async function saveService(
  id: unknown,
  input: unknown,
): Promise<SettingsResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  if (!isServiceId(id)) return { error: "Unknown service." };

  return reportStoreErrors(async () => {
    const draft = parseDraft(input);
    const internalLink = draft.internalLink.trim()
      ? normalizeUrl(draft.internalLink)
      : "";
    if (internalLink === null) {
      return { error: "The internal link isn't a valid URL." };
    }
    const externalLink = draft.externalLink.trim()
      ? normalizeUrl(draft.externalLink)
      : "";
    if (externalLink === null) {
      return { error: "The external (Tailscale) link isn't a valid URL." };
    }

    const envManaged = isEnvManaged(id);
    const config = envManaged ? null : resolveDraft(id, draft);
    if (config && "error" in config) return config;

    updateConfig((stored) => {
      if (config) {
        stored.services[id] = { url: config.baseUrl, apiKey: config.apiKey };
      }
      if (internalLink || externalLink) {
        stored.links[id] = {
          ...(internalLink ? { internal: internalLink } : {}),
          ...(externalLink ? { external: externalLink } : {}),
        };
      } else {
        delete stored.links[id];
      }
    });
    revalidatePath("/", "layout");

    // Saved even if the check fails: the service may just be down right now
    const active = serviceConfig(id);
    return { saved: true, check: active && (await checkService(id, active)) };
  });
}

export async function removeService(id: unknown): Promise<SettingsResult> {
  if (!(await isAdmin())) return SIGNED_OUT;
  if (!isServiceId(id)) return { error: "Unknown service." };

  return reportStoreErrors(async () => {
    updateConfig((stored) => {
      delete stored.services[id];
      delete stored.links[id];
    });
    revalidatePath("/", "layout");
    return { saved: true, check: null };
  });
}

function parseWeatherDraft(input: unknown): {
  location: string;
  label: string;
} {
  const { location, label } = (input ?? {}) as Record<string, unknown>;
  return {
    location: String(location ?? ""),
    label: String(label ?? ""),
  };
}

export async function testWeather(input: unknown): Promise<SettingsResult> {
  if (!(await isAdmin())) return SIGNED_OUT;

  return reportStoreErrors(async () => {
    const config = isWeatherEnvManaged()
      ? (weatherConfig() ?? {
          error:
            weatherEnvProblem() ??
            "WEATHER_LOCATION isn't configured properly.",
        })
      : await resolveWeatherDraft(parseWeatherDraft(input));
    if ("error" in config) return config;
    return { saved: false, check: await checkWeather(config) };
  });
}

export async function saveWeather(input: unknown): Promise<SettingsResult> {
  if (!(await isAdmin())) return SIGNED_OUT;

  return reportStoreErrors(async () => {
    if (isWeatherEnvManaged()) {
      return {
        error:
          "Weather is configured via environment variables. Clear WEATHER_LOCATION to edit it here.",
      };
    }
    const config = await resolveWeatherDraft(parseWeatherDraft(input));
    if ("error" in config) return config;

    updateConfig((stored) => {
      stored.weather = {
        lat: config.lat,
        lon: config.lon,
        ...(config.zip ? { zip: config.zip } : {}),
        ...(config.label ? { label: config.label } : {}),
      };
    });
    clearWeatherCache();
    revalidatePath("/", "layout");
    revalidatePath("/weather");

    return { saved: true, check: await checkWeather(config) };
  });
}

export async function removeWeather(): Promise<SettingsResult> {
  if (!(await isAdmin())) return SIGNED_OUT;

  return reportStoreErrors(async () => {
    updateConfig((stored) => {
      delete stored.weather;
    });
    clearWeatherCache();
    revalidatePath("/", "layout");
    revalidatePath("/weather");
    return { saved: true, check: null };
  });
}
