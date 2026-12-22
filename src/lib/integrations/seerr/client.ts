// Server-only Seerr (Overseerr-compatible API) fetchers.

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import { asUnreachable, fetchJson, wrongApp } from "../http";

const cfg = () => serviceConfig("seerr");


export interface SeerrRequest {
  id: number;
  type: "movie" | "tv" | string;
  title: string;
  requestedBy: string;
  requestedAt: string;
}

interface RawRequestPage {
  pageInfo: { results: number };
  results: {
    id: number;
    type: string;
    createdAt: string;
    requestedBy?: { displayName?: string };
    media?: { tmdbId?: number; mediaType?: string };
  }[];
}

const request = <T>(c: ServiceConfig, path: string) =>
  fetchJson<T>(`${c.baseUrl}/api/v1${path}`, { "X-Api-Key": c.apiKey });

export async function probeSeerr(c: ServiceConfig): Promise<string> {
  // Unlike /status, this needs a valid key (and makes no calls to GitHub)
  const { version } = await request<{ version?: string }>(c, "/settings/about");
  if (!version) throw wrongApp();
  return version;
}

async function api<T>(path: string): Promise<T> {
  const c = cfg();
  if (!c) throw new Error("Seerr is not configured");
  return request<T>(c, path);
}

/** Request objects carry only a tmdbId — titles need a per-item lookup. */
async function lookupTitle(
  mediaType: string | undefined,
  tmdbId: number | undefined,
): Promise<string> {
  if (!tmdbId) return "(unknown)";
  try {
    if (mediaType === "tv") {
      const tv = await api<{ name?: string }>(`/tv/${tmdbId}`);
      return tv.name ?? "(unknown)";
    }
    const movie = await api<{ title?: string }>(`/movie/${tmdbId}`);
    return movie.title ?? "(unknown)";
  } catch {
    return "(unknown)";
  }
}

export async function getPendingRequests(): Promise<
  IntegrationResult<{ total: number; requests: SeerrRequest[] }>
> {
  if (!cfg()) return { status: "disabled" };
  try {
    const page = await api<RawRequestPage>(
      "/request?take=8&filter=pending&sort=added",
    );
    const requests = await Promise.all(
      page.results.map(async (r) => ({
        id: r.id,
        type: r.media?.mediaType ?? r.type,
        title: await lookupTitle(r.media?.mediaType, r.media?.tmdbId),
        requestedBy: r.requestedBy?.displayName ?? "unknown",
        requestedAt: r.createdAt,
      })),
    );
    return {
      status: "ok",
      data: { total: page.pageInfo.results, requests },
    };
  } catch (err) {
    return asUnreachable(err);
  }
}
