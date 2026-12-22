// Server-only Tautulli fetchers. Tautulli fronts Plex activity data since the
// Plex server itself isn't directly reachable (plex.tv handles that handoff).

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import {
  asUnreachable,
  badKey,
  fetchJson,
  IntegrationError,
  wrongApp,
} from "../http";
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

/**
 * When Tautulli loses Plex it still reports success, with empty lists, so
 * "nothing playing" and "no idea" look the same. Ask it which one it is.
 */
async function requirePlex(c: ServiceConfig): Promise<void> {
  // If this call itself fails, let the caller's main request report why
  const status = await api<{ connected?: boolean }>(c, "server_status").catch(
    () => null,
  );
  if (status?.connected === false) {
    throw new IntegrationError(
      "can't reach Plex",
      "Tautulli is running, but it can't reach your Plex server. Check that Plex is up, and the Plex address in Tautulli under Settings → Plex Media Server.",
    );
  }
}

export async function probeTautulli(c: ServiceConfig): Promise<string> {
  const [{ tautulli_version: version }] = await Promise.all([
    api<{ tautulli_version?: string }>(c, "get_tautulli_info"),
    requirePlex(c),
  ]);
  if (!version) throw wrongApp();
  return version;
}

export async function getActivity(): Promise<
  IntegrationResult<TautulliSession[]>
> {
  const c = cfg();
  if (!c) return { status: "disabled" };
  try {
    const [data] = await Promise.all([
      api<TautulliActivityData>(c, "get_activity"),
      requirePlex(c),
    ]);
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

// Everything except "other_video": libraries with no metadata (home videos,
// download folders), where titles are file names and posters are video frames.
const RECENT_TYPES = ["movie", "show", "artist"];

export async function getRecentlyAdded(
  count = 12,
): Promise<IntegrationResult<TautulliRecentItem[]>> {
  const c = cfg();
  if (!c) return { status: "disabled" };
  try {
    const [byType] = await Promise.all([
      Promise.all(
        RECENT_TYPES.map((type) =>
          api<TautulliRecentData>(
            c,
            "get_recently_added",
            // Extra, because several episodes can collapse into one show
            `&count=${count * 3}&media_type=${type}`,
          ),
        ),
      ),
      requirePlex(c),
    ]);
    const items = byType
      .flatMap((data) => data.recently_added ?? [])
      .map(
        (m): TautulliRecentItem => ({
          // Episodes, seasons and albums stand for their show or artist
          id: m.grandparent_rating_key || m.parent_rating_key || m.rating_key,
          title: m.grandparent_title || m.parent_title || m.title,
          mediaType: m.media_type,
          year: m.year ? Number(m.year) : undefined,
          addedAt: Number(m.added_at) || 0,
          thumb: m.grandparent_thumb || m.parent_thumb || m.thumb,
        }),
      )
      .sort((a, b) => b.addedAt - a.addedAt)
      .filter((m, i, all) => all.findIndex((x) => x.id === m.id) === i)
      .slice(0, count);
    return { status: "ok", data: items };
  } catch (err) {
    return asUnreachable(err);
  }
}

/** Browser-safe URL for artwork (proxied via Tautulli's pms_image_proxy). */
export function tautulliImageUrl(thumb: string, width = 240): string {
  return `/api/tautulli/image?img=${encodeURIComponent(thumb)}&w=${width}`;
}
