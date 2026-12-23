"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  LAYOUT_STORAGE_KEY,
  isLayoutCustomized,
  mergeVisibleOrder,
  moveTileByOffset,
  moveTileRelative,
  parseStoredLayout,
  resolveLayout,
  type StoredDashboardLayout,
  type TileId,
  type TileSize,
} from "@/lib/dashboard/layout";

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedParsed: StoredDashboardLayout | null = null;
let fallbackLayout: StoredDashboardLayout | null = null;
let storageUnavailable = false;

function emit() {
  for (const listener of listeners) listener();
}

function getSnapshot(): StoredDashboardLayout | null {
  if (typeof window === "undefined") return null;
  if (storageUnavailable) return fallbackLayout;
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedParsed = parseStoredLayout(raw);
    }
    return cachedParsed;
  } catch {
    storageUnavailable = true;
    return fallbackLayout;
  }
}

function getServerSnapshot(): StoredDashboardLayout | null {
  return null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === LAYOUT_STORAGE_KEY) {
      cachedRaw = undefined;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function saveLayout(next: StoredDashboardLayout | null) {
  fallbackLayout = next;
  if (typeof window === "undefined") return;

  if (!storageUnavailable) {
    try {
      if (next === null) {
        window.localStorage.removeItem(LAYOUT_STORAGE_KEY);
        cachedRaw = null;
        cachedParsed = null;
      } else {
        const serialized = JSON.stringify(next);
        window.localStorage.setItem(LAYOUT_STORAGE_KEY, serialized);
        cachedRaw = serialized;
        cachedParsed = next;
      }
    } catch {
      storageUnavailable = true;
    }
  }
  emit();
}

export function useDashboardLayout(enabledIds: readonly TileId[]) {
  const stored = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const tiles = useMemo(
    () => resolveLayout(enabledIds, stored),
    [enabledIds, stored],
  );

  const customized = useMemo(
    () => isLayoutCustomized(enabledIds, tiles),
    [enabledIds, tiles],
  );

  const commitOrder = useCallback(
    (nextVisibleOrder: TileId[]) => {
      const current = getSnapshot();
      const mergedOrder = mergeVisibleOrder(
        current?.order ?? [],
        nextVisibleOrder,
      );
      saveLayout({
        version: 1,
        order: mergedOrder,
        sizes: { ...(current?.sizes ?? {}) },
      });
    },
    [],
  );

  const moveTile = useCallback(
    (sourceId: TileId, targetId: TileId, position: "before" | "after") => {
      const currentOrder = tiles.map((t) => t.id);
      const nextOrder = moveTileRelative(currentOrder, sourceId, targetId, position);
      commitOrder(nextOrder);
    },
    [tiles, commitOrder],
  );

  const nudgeTile = useCallback(
    (id: TileId, delta: -1 | 1) => {
      const currentOrder = tiles.map((t) => t.id);
      const nextOrder = moveTileByOffset(currentOrder, id, delta);
      commitOrder(nextOrder);
    },
    [tiles, commitOrder],
  );

  const setTileSize = useCallback(
    (id: TileId, size: TileSize) => {
      const current = getSnapshot();
      const visibleOrder = tiles.map((t) => t.id);
      const mergedOrder = mergeVisibleOrder(current?.order ?? [], visibleOrder);
      saveLayout({
        version: 1,
        order: mergedOrder,
        sizes: {
          ...(current?.sizes ?? {}),
          [id]: size,
        },
      });
    },
    [tiles],
  );

  const resetLayout = useCallback(() => {
    saveLayout(null);
  }, []);

  return {
    tiles,
    customized,
    moveTile,
    nudgeTile,
    setTileSize,
    resetLayout,
  };
}
