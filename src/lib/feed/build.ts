// Turns integration results into the feed. Pure, so it can be unit tested.

import type { UpcomingMovie } from "../integrations/radarr/client.ts";
import type { SabQueue } from "../integrations/sabnzbd/types.ts";
import type { SeerrRequest } from "../integrations/seerr/client.ts";
import type { UpcomingEpisode } from "../integrations/sonarr/client.ts";
import type {
  PrinterState,
  PrinterStatus,
} from "../integrations/studio/types.ts";
import { tautulliImageUrl } from "../integrations/tautulli/image.ts";
import type {
  TautulliRecentItem,
  TautulliSession,
} from "../integrations/tautulli/types.ts";
import type { IntegrationResult } from "../integrations/types.ts";
import { formatBytesPair } from "../integrations/unraid/parse.ts";
import type {
  UnraidArrayHealth,
  UnraidStatus,
} from "../integrations/unraid/types.ts";
import type {
  WorkhorseState,
  WorkhorseStatus,
} from "../integrations/workhorse/types.ts";
import type { WeatherForecast } from "../integrations/weather/types.ts";
import type {
  DashboardFeed,
  FeedItem,
  FeedSection,
  FeedTone,
} from "./types.ts";

export interface FeedSources {
  activity: IntegrationResult<TautulliSession[]>;
  weather: IntegrationResult<WeatherForecast>;
  unraid: IntegrationResult<UnraidStatus>;
  workhorse: IntegrationResult<WorkhorseStatus>;
  printers: IntegrationResult<PrinterStatus[]>;
  downloads: IntegrationResult<SabQueue>;
  movies: IntegrationResult<UpcomingMovie[]>;
  episodes: IntegrationResult<UpcomingEpisode[]>;
  requests: IntegrationResult<{ total: number; requests: SeerrRequest[] }>;
  recent: IntegrationResult<TautulliRecentItem[]>;
}

export function buildFeed(sources: FeedSources, now: Date): DashboardFeed {
  const sections = [
    section("now-playing", "Now playing", "cards", "Nothing playing", [
      from("Tautulli", sources.activity, (all) => all.map(session)),
    ]),
    section("weather", "Weather", "cards", "No forecast available", [
      from("Weather", sources.weather, weatherItems),
    ]),
    section("systems", "Systems", "cards", "Nothing to report", [
      from("Unraid", sources.unraid, (s) => [unraid(s)]),
      from("Workhorse", sources.workhorse, (s) => [workhorse(s)]),
      from("Studio", sources.printers, (all) => all.map(printer)),
    ]),
    section("downloads", "Downloads", "cards", "Queue is empty", [
      from("SABnzbd", sources.downloads, downloads),
    ]),
    section("upcoming", "Coming up", "cards", "Nothing in the next week", [
      from("Radarr", sources.movies, (all) => all.map(movie)),
      from("Sonarr", sources.episodes, (all) => all.map(episode)),
    ]),
    section("requests", "Requests", "cards", "No pending requests", [
      from("Seerr", sources.requests, (r) => r.requests.map(request)),
    ]),
    section("recently-added", "Recently added", "posters", "Nothing new", [
      from("Tautulli", sources.recent, (all) => all.map(recent)),
    ]),
  ].filter((s) => s !== null);

  // Radarr and Sonarr share a section, so interleave them. ISO dates sort as text.
  sections
    .find((s) => s.id === "upcoming")
    ?.items.sort((a, b) => (a.date ?? "~").localeCompare(b.date ?? "~"));

  return { generatedAt: now.toISOString(), sections };
}

type Part = { items: FeedItem[]; error?: string } | null;

/** Null when the service isn't configured. */
function from<T>(
  service: string,
  result: IntegrationResult<T>,
  toItems: (data: T) => FeedItem[],
): Part {
  if (result.status === "disabled") return null;
  if (result.status === "unreachable") {
    return { items: [], error: `${service}: ${result.error}` };
  }
  return { items: toItems(result.data) };
}

function section(
  id: string,
  title: string,
  layout: FeedSection["layout"],
  empty: string,
  parts: Part[],
): FeedSection | null {
  const active = parts.filter((p) => p !== null);
  if (active.length === 0) return null;
  const items = active.flatMap((p) => p.items);
  const messages = active.flatMap((p) => p.error ?? []);
  // With a service down, "nothing playing" could be wrong. Just say it's down.
  if (items.length === 0 && messages.length === 0) messages.push(empty);
  return { id, title, layout, items, messages };
}

/** Joins the parts that have something to say. Undefined if none do. */
const line = (...parts: (string | false | undefined)[]) =>
  parts.filter(Boolean).join(" · ") || undefined;

function session(s: TautulliSession): FeedItem {
  return {
    id: s.id,
    title: s.title,
    subtitle: line(s.user, s.state === "paused" && "Paused"),
    detail: s.transcodeDecision === "transcode" ? "Transcoding" : undefined,
    progress: s.progressPercent,
    image: s.thumb && tautulliImageUrl(s.thumb, 240),
    tone: s.state === "paused" ? "muted" : "active",
  };
}

const ARRAY: Record<UnraidArrayHealth, { label: string; tone: FeedTone }> = {
  started: { label: "Array healthy", tone: "good" },
  parity: { label: "Parity check", tone: "active" },
  degraded: { label: "Array degraded", tone: "bad" },
  stopped: { label: "Array stopped", tone: "bad" },
};

function unraid(s: UnraidStatus): FeedItem {
  const { label, tone } = ARRAY[s.arrayHealth];
  const parity = s.arrayHealth === "parity" ? s.parityCheck?.progress : undefined;
  return {
    id: "unraid",
    title: s.hostname,
    subtitle: line(
      parity === undefined ? label : `${label} ${Math.round(parity)}%`,
      s.diskAlerts > 0 && plural(s.diskAlerts, "disk alert"),
    ),
    detail: line(
      s.cpuPercent !== undefined && `CPU ${Math.round(s.cpuPercent)}%`,
      s.ramPercent !== undefined && `RAM ${Math.round(s.ramPercent)}%`,
      s.arrayUsedBytes !== undefined &&
        s.arrayTotalBytes !== undefined &&
        formatBytesPair(s.arrayUsedBytes, s.arrayTotalBytes),
    ),
    progress: parity,
    tone: s.diskAlerts > 0 && tone !== "bad" ? "warning" : tone,
  };
}

const WORKHORSE: Record<WorkhorseState, { label: string; tone: FeedTone }> = {
  idle: { label: "Idle", tone: "good" },
  working: { label: "Working", tone: "active" },
  gaming: { label: "Gaming", tone: "warning" },
  sharing: { label: "Sharing", tone: "warning" },
  paused: { label: "Paused", tone: "muted" },
};

function workhorse(s: WorkhorseStatus): FeedItem {
  const { label, tone } = WORKHORSE[s.state];
  const doing =
    s.state === "working"
      ? s.runningTask
      : s.state === "gaming" || s.state === "sharing"
        ? s.game
        : undefined;
  return {
    id: "workhorse",
    title: "Workhorse",
    subtitle: line(label, doing, s.queued > 0 && `${s.queued} queued`),
    detail: line(
      s.gpuUtil !== undefined && `GPU ${s.gpuUtil}%`,
      s.vramUsedGb !== undefined &&
        s.vramTotalGb !== undefined &&
        `VRAM ${Math.round(s.vramUsedGb)} / ${Math.round(s.vramTotalGb)} GB`,
    ),
    tone,
  };
}

const PRINTER_TONE: Record<PrinterState, FeedTone> = {
  printing: "active",
  paused: "warning",
  finished: "good",
  failed: "bad",
  idle: "muted",
};

function printer(p: PrinterStatus, index: number): FeedItem {
  const base = { id: `printer-${index}`, title: p.name || "3D printer" };
  if (!p.online) {
    return { ...base, subtitle: "Offline", detail: p.reason, tone: "muted" };
  }
  const active = p.state === "printing" || p.state === "paused";
  return {
    ...base,
    subtitle: line(p.stage, p.state !== "idle" && p.jobName),
    detail: line(
      active && `${Math.round(p.percentage)}%`,
      active && p.remainingMin !== undefined && `${duration(p.remainingMin)} left`,
      p.alertCount > 0 && plural(p.alertCount, "alert"),
    ),
    progress: active ? p.percentage : undefined,
    tone: p.alertCount > 0 && p.state !== "failed" ? "warning" : PRINTER_TONE[p.state],
  };
}

function downloads(queue: SabQueue): FeedItem[] {
  return queue.slots.map((slot, i) => {
    const active = slot.status === "Downloading" && !queue.paused;
    return {
      id: String(i),
      title: slot.filename,
      subtitle: queue.paused ? "Paused" : slot.status,
      detail: active
        ? line(queue.speed.trim() && `${queue.speed.trim()}B/s`, `${slot.timeleft} left`)
        : undefined,
      progress: slot.percentage,
      tone: active ? "active" : "muted",
    };
  });
}

function movie(m: UpcomingMovie): FeedItem {
  return {
    id: `movie-${m.id}`,
    title: m.title,
    subtitle: "Movie",
    // Radarr's release dates are midnight UTC, which is the day before in the US
    date: m.releaseDate?.slice(0, 10),
  };
}

function episode(e: UpcomingEpisode): FeedItem {
  return {
    id: `episode-${e.id}`,
    title: e.series,
    subtitle: line(e.episodeLabel, e.title),
    date: e.airDate,
  };
}

function request(r: SeerrRequest): FeedItem {
  return {
    id: String(r.id),
    title: r.title,
    subtitle: `Requested by ${r.requestedBy}`,
    detail: r.type === "tv" ? "TV show" : "Movie",
  };
}

function recent(m: TautulliRecentItem): FeedItem {
  return {
    id: m.id,
    title: m.title,
    subtitle: m.year ? String(m.year) : undefined,
    image: m.thumb && tautulliImageUrl(m.thumb, 300),
  };
}

function weatherItems(forecast: WeatherForecast): FeedItem[] {
  const { location, current, alerts, daily } = forecast;
  const items: FeedItem[] = [];

  const highLow = line(
    current.highF !== undefined && `H ${current.highF}°`,
    current.lowF !== undefined && `L ${current.lowF}°`,
  );
  const wind =
    current.windSpeedMph !== undefined
      ? [
          `${current.windSpeedMph} mph`,
          current.windDirection,
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  const topAlert = alerts[0];
  const currentTone: FeedTone = topAlert
    ? topAlert.severity === "extreme" || topAlert.severity === "severe"
      ? "bad"
      : "warning"
    : "active";

  items.push({
    id: "weather-now",
    title: `${current.tempF}° · ${current.condition}`,
    subtitle: line(location.name, highLow),
    detail: line(
      current.feelsLikeF !== undefined && `Feels ${current.feelsLikeF}°`,
      wind,
      current.precipChance !== undefined &&
        current.precipChance > 0 &&
        `${current.precipChance}% precip`,
    ),
    tone: currentTone,
    destination: "weather",
  });

  if (topAlert) {
    items.push({
      id: "weather-alert",
      title: topAlert.event,
      subtitle:
        alerts.length > 1
          ? `${alerts.length} active NWS alerts`
          : "Active NWS alert",
      detail: topAlert.headline,
      date: topAlert.expires,
      tone:
        topAlert.severity === "extreme" || topAlert.severity === "severe"
          ? "bad"
          : "warning",
      destination: "weather",
    });
  }

  const today = daily[0];
  if (today?.day && today.night) {
    items.push({
      id: "weather-tonight",
      title: `${today.night.name} · ${today.night.tempF}°`,
      subtitle: today.night.condition,
      detail: line(
        today.night.precipChance !== undefined &&
          today.night.precipChance > 0 &&
          `${today.night.precipChance}% precip`,
        [today.night.windSpeed, today.night.windDirection]
          .filter(Boolean)
          .join(" ") || undefined,
      ),
      destination: "weather",
    });
  }

  const upcomingCount = topAlert ? 1 : 2;
  for (const day of daily.slice(1, 1 + upcomingCount)) {
    const temps =
      day.highF !== undefined && day.lowF !== undefined
        ? `${day.highF}° / ${day.lowF}°`
        : day.highF !== undefined
          ? `${day.highF}°`
          : day.lowF !== undefined
            ? `${day.lowF}°`
            : undefined;
    items.push({
      id: `weather-day-${day.id}`,
      title: line(day.name, temps) ?? day.name,
      subtitle: day.condition,
      detail: line(
        day.precipChance !== undefined &&
          day.precipChance > 0 &&
          `${day.precipChance}% precip`,
        day.windSummary,
      ),
      tone:
        day.precipChance !== undefined && day.precipChance >= 50
          ? "active"
          : undefined,
      destination: "weather",
    });
  }

  return items;
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
