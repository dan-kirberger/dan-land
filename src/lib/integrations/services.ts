// Static facts about each integration. Safe to import from client components:
// no URLs, keys or env access in here.

export const SERVICE_IDS = [
  "tautulli",
  "sabnzbd",
  "seerr",
  "radarr",
  "sonarr",
] as const;

export type ServiceId = (typeof SERVICE_IDS)[number];

export interface ServiceInfo {
  id: ServiceId;
  name: string;
  summary: string;
  /** Example URL, using the service's default port */
  urlExample: string;
  /** Where to find the API key in the service's own UI */
  keyHint: string;
}

export const SERVICES: ServiceInfo[] = [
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
];

export function isServiceId(value: unknown): value is ServiceId {
  return SERVICE_IDS.includes(value as ServiceId);
}
