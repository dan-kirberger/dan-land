// Shared helpers for internal (LAN) vs external (Tailscale) browser links.
// Safe to import from both Server and Client Components.

export const LINK_MODE_STORAGE_KEY = "dan-land:link-mode:v1";

export type LinkMode = "internal" | "external";

export interface ServiceWebLinks {
  /** LAN / local-network address for the browser */
  internal?: string;
  /** Tailscale / external address for the browser */
  external?: string;
}

export function isLinkMode(value: unknown): value is LinkMode {
  return value === "internal" || value === "external";
}

export function parseStoredLinkMode(raw: string | null): LinkMode | null {
  return isLinkMode(raw) ? raw : null;
}

/** Extract hostname from a Host header or URL hostname (handles IPv6 and :port). */
export function extractHostname(hostHeaderOrHostname: string): string {
  const trimmed = hostHeaderOrHostname.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end > 1 ? trimmed.slice(1, end) : "";
  }
  const colon = trimmed.indexOf(":");
  return colon === -1 ? trimmed : trimmed.slice(0, colon);
}

/** True for Tailscale MagicDNS (*.ts.net) and Tailscale CGNAT (100.64.0.0/10). */
export function isTailscaleHost(hostHeaderOrHostname: string): boolean {
  const host = extractHostname(hostHeaderOrHostname);
  if (!host) return false;
  if (host.endsWith(".ts.net")) return true;
  const match = /^100\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return false;
  const second = Number(match[1]);
  const third = Number(match[2]);
  const fourth = Number(match[3]);
  return second >= 64 && second <= 127 && third <= 255 && fourth <= 255;
}

/** Pick the default link mode from the host the user opened dan-land on. */
export function defaultLinkModeForHost(
  hostHeaderOrHostname: string | null | undefined,
): LinkMode {
  return hostHeaderOrHostname && isTailscaleHost(hostHeaderOrHostname)
    ? "external"
    : "internal";
}

/** Choose the best URL for the active link mode, falling back if only one is set. */
export function resolveServiceLink(
  links: ServiceWebLinks | undefined,
  mode: LinkMode,
): string | undefined {
  if (!links) return undefined;
  return mode === "external"
    ? (links.external ?? links.internal)
    : (links.internal ?? links.external);
}
