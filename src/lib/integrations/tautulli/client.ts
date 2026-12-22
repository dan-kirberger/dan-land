// Server-only Tautulli fetchers. Tautulli fronts Plex activity data since the
// Plex server itself isn't directly reachable (plex.tv handles that handoff).

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import { asUnreachable, badKey, fetchJson, wrongApp } from "../http";
import type {
  TautulliActivityData,
  TautulliRecentData,
  TautulliRecentItem,
  TautulliResponse,
  TautulliSession,
} from "./types";

const cfg = () => serviceConfig("tautulli");


export const tautulliApiUrl = (c: ServiceConfig, cmd: string, params = "") =>
  `${c.baseUrl}/api/v2?apikey=${encodeURIComponent(c.apiKey)}&cmd=${cmd}${params}`;

async function api<T>(
  c: ServiceConfig,
  cmd: string,
  params?: string,
): Promise<T> {
  const { response } = await fetchJson<Partial<TautulliResponse<T>>>(
    tautulliApiUrl(c, cmd, params),
  );
  if (!response) throw wrongApp();
  // Some versions report a bad key as HTTP 200 with an error in the body
  if (/apikey/i.test(response.message ?? "")) throw badKey();
  return response.data;
}

export async function probeTautulli(c: ServiceConfig): Promise<string> {
  const { tautulli_version: version } = await api<{
    tautulli_version?: string;
  }>(c, "get_tautulli_info");
  if (!version) throw wrongApp();
  return version;
}

export async function getActivity(): Promise<
  IntegrationResult<TautulliSession[]>
> {
  const c = cfg();
  if (!c) return { status: "disabled" };
  try {
    const data = await api<TautulliActivityData>(c, "get_activity");
    const sessions = (data.sessions ?? []).map(
      (s): TautulliSession => ({
        id: s.session_key,
        user: s.user,
        title: s.full_title,
        mediaType: s.media_type,
        state: s.state,
        progressPercent: Number(s.progress_percent) || 0,
        transcodeDecision: s.transcode_decision,
        thumb: s.grandparent_thumb || s.thumb,
      }),
    );
    return { status: "ok", data: sessions };
  } catch (err) {
    return asUnreachable(err);
  }
}

export async function getRecentlyAdded(
  count = 12,
): Promise<IntegrationResult<TautulliRecentItem[]>> {
  const c = cfg();
  if (!c) return { status: "disabled" };
  try {
    const data = await api<TautulliRecentData>(
      c,
      "get_recently_added",
      `&count=${count}`,
    );
    const items = (data.recently_added ?? []).map(
      (m): TautulliRecentItem => ({
        id: m.rating_key,
        // Episodes/seasons: prefer the show title
        title: m.grandparent_title || m.parent_title || m.title,
        mediaType: m.media_type,
        year: m.year ? Number(m.year) : undefined,
        addedAt: Number(m.added_at) || 0,
        thumb: m.grandparent_thumb || m.parent_thumb || m.thumb,
      }),
    );
    return { status: "ok", data: items };
  } catch (err) {
    return asUnreachable(err);
  }
}

/** Browser-safe URL for artwork (proxied via Tautulli's pms_image_proxy). */
export function tautulliImageUrl(thumb: string, width = 240): string {
  return `/api/tautulli/image?img=${encodeURIComponent(thumb)}&w=${width}`;
}
