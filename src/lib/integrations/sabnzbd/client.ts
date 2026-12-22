// Server-only SABnzbd fetchers.

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import { asUnreachable, badKey, fetchJson, wrongApp } from "../http";
import type { SabQueue, SabQueueResponse } from "./types";

const cfg = () => serviceConfig("sabnzbd");


async function api<T>(c: ServiceConfig, params: string): Promise<T> {
  const body = await fetchJson<T & { error?: string }>(
    `${c.baseUrl}/api?output=json&apikey=${encodeURIComponent(c.apiKey)}&${params}`,
  );
  // Some versions report a bad key as HTTP 200 with an error in the body
  if (/api key/i.test(body.error ?? "")) throw badKey();
  return body;
}

export async function probeSabnzbd(
  c: ServiceConfig,
): Promise<string | undefined> {
  // "version" answers without a key, so it's the queue call that proves the key
  const [body, version] = await Promise.all([
    api<Partial<SabQueueResponse>>(c, "mode=queue&limit=1"),
    api<{ version?: string }>(c, "mode=version").catch(() => null),
  ]);
  if (!body.queue) throw wrongApp();
  return version?.version;
}

export async function getSabQueue(): Promise<IntegrationResult<SabQueue>> {
  const c = cfg();
  if (!c) return { status: "disabled" };
  try {
    const body = await api<SabQueueResponse>(c, "mode=queue&limit=10");
    return {
      status: "ok",
      data: {
        paused: body.queue.paused,
        speed: body.queue.speed,
        slots: body.queue.slots.map((s) => ({
          filename: s.filename,
          status: s.status,
          percentage: Number(s.percentage) || 0,
          timeleft: s.timeleft,
          sizeLeftMb: Number(s.mbleft) || 0,
        })),
      },
    };
  } catch (err) {
    return asUnreachable(err);
  }
}
