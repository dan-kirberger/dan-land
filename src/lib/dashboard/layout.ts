// Shared tile metadata and pure layout helpers for the home page grid.
// Safe to import from both Server and Client Components.

export const LAYOUT_STORAGE_KEY = "dan-land:dashboard-layout:v1";

export const TILE_IDS = [
  "weather",
  "unraid",
  "workhorse",
  "studio",
  "tautulli-now-playing",
  "sabnzbd",
  "tautulli-recently-added",
  "seerr",
  "radarr",
  "sonarr",
  "housewatcher",
  "t3code",
] as const;

export type TileId = (typeof TILE_IDS)[number];

export type TileSize = "small" | "large";

export interface TileMeta {
  id: TileId;
  label: string;
  defaultSize: TileSize;
}

export const TILE_META: Record<TileId, TileMeta> = {
  weather: {
    id: "weather",
    label: "Weather",
    defaultSize: "small",
  },
  unraid: {
    id: "unraid",
    label: "Unraid",
    defaultSize: "small",
  },
  workhorse: {
    id: "workhorse",
    label: "Workhorse",
    defaultSize: "small",
  },
  studio: {
    id: "studio",
    label: "Studio",
    defaultSize: "small",
  },
  "tautulli-now-playing": {
    id: "tautulli-now-playing",
    label: "Plex — Now Playing",
    defaultSize: "small",
  },
  sabnzbd: {
    id: "sabnzbd",
    label: "SABnzbd — Queue",
    defaultSize: "small",
  },
  "tautulli-recently-added": {
    id: "tautulli-recently-added",
    label: "Plex — Recently Added",
    defaultSize: "large",
  },
  seerr: {
    id: "seerr",
    label: "Seerr — Pending Requests",
    defaultSize: "small",
  },
  radarr: {
    id: "radarr",
    label: "Radarr",
    defaultSize: "small",
  },
  sonarr: {
    id: "sonarr",
    label: "Sonarr",
    defaultSize: "small",
  },
  housewatcher: {
    id: "housewatcher",
    label: "House Watcher",
    defaultSize: "small",
  },
  t3code: {
    id: "t3code",
    label: "T3 Code",
    defaultSize: "small",
  },
};

export interface StoredDashboardLayout {
  version: 1;
  order: TileId[];
  sizes: Partial<Record<TileId, TileSize>>;
}

export interface ResolvedTile {
  id: TileId;
  size: TileSize;
}

export function isTileId(value: unknown): value is TileId {
  return typeof value === "string" && TILE_IDS.includes(value as TileId);
}

export function isTileSize(value: unknown): value is TileSize {
  return value === "small" || value === "large";
}

/** Parse and sanitize JSON from localStorage. Returns null on invalid input. */
export function parseStoredLayout(raw: string | null): StoredDashboardLayout | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (record.version !== 1) return null;

    const order: TileId[] = [];
    if (Array.isArray(record.order)) {
      const seen = new Set<TileId>();
      for (const item of record.order) {
        if (isTileId(item) && !seen.has(item)) {
          seen.add(item);
          order.push(item);
        }
      }
    }

    const sizes: Partial<Record<TileId, TileSize>> = {};
    if (record.sizes && typeof record.sizes === "object") {
      for (const [key, val] of Object.entries(record.sizes)) {
        if (isTileId(key) && isTileSize(val)) {
          sizes[key] = val;
        }
      }
    }

    return { version: 1, order, sizes };
  } catch {
    return null;
  }
}

/** Default tile order for the currently enabled tiles. */
export function defaultOrderFor(enabledIds: readonly TileId[]): TileId[] {
  const enabledSet = new Set(enabledIds);
  return TILE_IDS.filter((id) => enabledSet.has(id));
}

/** Combine enabled tiles with saved per-device preferences. */
export function resolveLayout(
  enabledIds: readonly TileId[],
  stored: StoredDashboardLayout | null,
): ResolvedTile[] {
  const canonical = defaultOrderFor(enabledIds);
  if (!stored) {
    return canonical.map((id) => ({ id, size: TILE_META[id].defaultSize }));
  }

  const enabledSet = new Set(canonical);
  const ordered: TileId[] = [];
  const seen = new Set<TileId>();

  for (const id of stored.order) {
    if (enabledSet.has(id) && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }
  for (const id of canonical) {
    if (!seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }

  return ordered.map((id) => ({
    id,
    size: stored.sizes[id] ?? TILE_META[id].defaultSize,
  }));
}

/** Whether the resolved layout differs from the defaults for these tiles. */
export function isLayoutCustomized(
  enabledIds: readonly TileId[],
  resolved: readonly ResolvedTile[],
): boolean {
  const canonical = defaultOrderFor(enabledIds);
  if (resolved.length !== canonical.length) return true;
  for (let i = 0; i < canonical.length; i++) {
    const id = canonical[i];
    const item = resolved[i];
    if (item.id !== id || item.size !== TILE_META[id].defaultSize) {
      return true;
    }
  }
  return false;
}

/**
 * Update stored order with a new visible ordering while preserving relative
 * slots of any tiles that are currently not configured/visible.
 */
export function mergeVisibleOrder(
  previousOrder: readonly TileId[],
  nextVisibleOrder: readonly TileId[],
): TileId[] {
  const visibleSet = new Set(nextVisibleOrder);
  const merged: TileId[] = [];
  let idx = 0;

  for (const id of previousOrder) {
    if (visibleSet.has(id)) {
      if (idx < nextVisibleOrder.length) {
        merged.push(nextVisibleOrder[idx++]);
      }
    } else {
      merged.push(id);
    }
  }
  while (idx < nextVisibleOrder.length) {
    merged.push(nextVisibleOrder[idx++]);
  }
  return merged;
}

/** Move a tile one step earlier (-1) or later (+1). */
export function moveTileByOffset(
  order: readonly TileId[],
  id: TileId,
  delta: -1 | 1,
): TileId[] {
  const index = order.indexOf(id);
  const target = index + delta;
  if (index === -1 || target < 0 || target >= order.length) {
    return [...order];
  }
  const next = [...order];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Move `sourceId` directly before or after `targetId`. */
export function moveTileRelative(
  order: readonly TileId[],
  sourceId: TileId,
  targetId: TileId,
  position: "before" | "after",
): TileId[] {
  if (sourceId === targetId) return [...order];
  if (!order.includes(sourceId) || !order.includes(targetId)) {
    return [...order];
  }
  const rest = order.filter((id) => id !== sourceId);
  const targetIndex = rest.indexOf(targetId);
  if (targetIndex === -1) return [...order];
  const insertAt = position === "before" ? targetIndex : targetIndex + 1;
  rest.splice(insertAt, 0, sourceId);
  return rest;
}
