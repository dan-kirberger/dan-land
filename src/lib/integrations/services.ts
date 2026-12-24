// Static facts about each integration. Safe to import from client components:
// no URLs, keys or env access in here.

export const SERVICE_IDS = [
  "unraid",
  "tautulli",
  "sabnzbd",
  "seerr",
  "radarr",
  "sonarr",
  "workhorse",
  "studio",
  "housewatcher",
  "t3code",
] as const;

export type ServiceId = (typeof SERVICE_IDS)[number];

export interface ServiceInfo {
  id: ServiceId;
  name: string;
  summary: string;
  /** Example URL, using the service's default port */
  urlExample: string;
  /** Where to find the API key in the service's own UI. Null: it has no key. */
  keyHint: string | null;
}

export const SERVICES: ServiceInfo[] = [
  {
    id: "unraid",
    name: "Unraid",
    summary: "Host server: CPU, memory, GPU info, array health, and disk stats.",
    urlExample: "http://192.168.1.10",
    keyHint: "Settings → Management Access → API Keys (Viewer role)",
  },
  {
    id: "tautulli",
    name: "Tautulli",
    summary: "Plex: now playing, transcodes, and recently added media.",
    urlExample: "http://tautulli:8181",
    keyHint: "Settings → Web Interface → API Key",
  },
  {
    id: "sabnzbd",
    name: "SABnzbd",
    summary: "Active download queue, speed, and remaining time.",
    urlExample: "http://sabnzbd:8080",
    keyHint: "Config → General → API Key (not the NZB Key)",
  },
  {
    id: "seerr",
    name: "Seerr",
    summary: "Pending movie and TV requests waiting on approval.",
    urlExample: "http://seerr:5055",
    keyHint: "Settings → General → API Key",
  },
  {
    id: "radarr",
    name: "Radarr",
    summary: "Movie queue and upcoming cinema/digital releases.",
    urlExample: "http://radarr:7878",
    keyHint: "Settings → General → API Key",
  },
  {
    id: "sonarr",
    name: "Sonarr",
    summary: "Episode download queue and upcoming TV airings.",
    urlExample: "http://sonarr:8989",
    keyHint: "Settings → General → API Key",
  },
  {
    id: "workhorse",
    name: "Workhorse",
    summary: "GPU worker: status, utilization, VRAM, and active jobs.",
    urlExample: "http://workhorse:8770",
    keyHint: null,
  },
  {
    id: "studio",
    name: "Studio",
    summary: "3D printer(s): current job, progress, and temperatures.",
    urlExample: "http://studio:8790",
    keyHint: null,
  },
  {
    id: "housewatcher",
    name: "House Watcher",
    summary: "Link to the 3D dollhouse, and whether its devices are live.",
    urlExample: "http://house-watcher:8000",
    keyHint: null,
  },
  {
    id: "t3code",
    name: "T3 Code",
    summary: "Quick-launch link to T3 Code in the browser and live server reachability.",
    urlExample: "http://192.168.1.10:3773",
    keyHint: null,
  },
];

/** False for apps that are open on the LAN/tailnet and have no API key. */
export const usesApiKey = (id: ServiceId) =>
  SERVICES.some((s) => s.id === id && s.keyHint !== null);

export function isServiceId(value: unknown): value is ServiceId {
  return SERVICE_IDS.includes(value as ServiceId);
}
