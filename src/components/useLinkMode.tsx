"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  LINK_MODE_STORAGE_KEY,
  parseStoredLinkMode,
  type LinkMode,
} from "@/lib/dashboard/links";

const DefaultLinkModeContext = createContext<LinkMode>("internal");

export function LinkModeProvider({
  defaultMode,
  children,
}: {
  defaultMode: LinkMode;
  children: ReactNode;
}) {
  return (
    <DefaultLinkModeContext.Provider value={defaultMode}>
      {children}
    </DefaultLinkModeContext.Provider>
  );
}

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedParsed: LinkMode | null = null;
let fallbackMode: LinkMode | null = null;
let storageUnavailable = false;

function emit() {
  for (const listener of listeners) listener();
}

function getSnapshot(): LinkMode | null {
  if (typeof window === "undefined") return null;
  if (storageUnavailable) return fallbackMode;
  try {
    const raw = window.localStorage.getItem(LINK_MODE_STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedParsed = parseStoredLinkMode(raw);
    }
    return cachedParsed;
  } catch {
    storageUnavailable = true;
    return fallbackMode;
  }
}

function getServerSnapshot(): LinkMode | null {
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
    if (e.key === null || e.key === LINK_MODE_STORAGE_KEY) {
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

function saveLinkMode(next: LinkMode | null) {
  fallbackMode = next;
  if (typeof window === "undefined") return;

  if (!storageUnavailable) {
    try {
      if (next === null) {
        window.localStorage.removeItem(LINK_MODE_STORAGE_KEY);
        cachedRaw = null;
        cachedParsed = null;
      } else {
        window.localStorage.setItem(LINK_MODE_STORAGE_KEY, next);
        cachedRaw = next;
        cachedParsed = next;
      }
    } catch {
      storageUnavailable = true;
    }
  }
  emit();
}

export function useLinkMode() {
  const defaultMode = useContext(DefaultLinkModeContext);
  const preference = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  const mode: LinkMode = preference ?? defaultMode;

  const setMode = useCallback((next: LinkMode) => {
    saveLinkMode(next);
  }, []);

  const resetMode = useCallback(() => {
    saveLinkMode(null);
  }, []);

  return { mode, preference, defaultMode, setMode, resetMode };
}
