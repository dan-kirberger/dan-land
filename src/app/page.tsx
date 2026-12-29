import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import {
  DashboardBoard,
  type DashboardTileSlot,
} from "@/components/DashboardBoard";
import { Card, CardSkeleton } from "@/components/cards/Card";
import { HouseWatcherCard } from "@/components/cards/HouseWatcherCard";
import { StudioCard } from "@/components/cards/StudioCard";
import { T3CodeCard } from "@/components/cards/T3CodeCard";
import { UnraidCard } from "@/components/cards/UnraidCard";
import { WeatherCard } from "@/components/cards/WeatherCard";
import { WorkhorseCard } from "@/components/cards/WorkhorseCard";
import { SabnzbdCard } from "@/components/cards/SabnzbdCard";
import { TautulliNowPlayingCard } from "@/components/cards/TautulliNowPlayingCard";
import { TautulliRecentlyAddedCard } from "@/components/cards/TautulliRecentlyAddedCard";
import { RadarrCard } from "@/components/cards/RadarrCard";
import { SonarrCard } from "@/components/cards/SonarrCard";
import { SeerrCard } from "@/components/cards/SeerrCard";
import { missingEnvVar, serviceConfig } from "@/lib/config/services";
import { weatherConfig, weatherEnvProblem } from "@/lib/config/weather";
import { defaultLinkModeForHost } from "@/lib/dashboard/links";
import { SERVICES, type ServiceId } from "@/lib/integrations/services";

// Live homelab data — never prerender
export const dynamic = "force-dynamic";

export default async function Dashboard() {
  // Half-configured services count: the strip explains what's missing
  const activeServices = SERVICES.filter(
    ({ id }) => serviceConfig(id) || missingEnvVar(id),
  );
  const inactiveServices = SERVICES.filter((s) => !activeServices.includes(s));
  const weatherEnabled = weatherConfig() !== null;
  const weatherActive = weatherEnabled || weatherEnvProblem() !== null;
  const active = [
    ...(weatherActive ? [{ id: "weather", name: "Weather" }] : []),
    ...activeServices.map(({ id, name }) => ({ id, name })),
  ];
  const inactiveNames = [
    ...(!weatherActive ? ["Weather"] : []),
    ...inactiveServices.map((s) => s.name),
  ];
  const enabled = (id: ServiceId) => serviceConfig(id) !== null;

  if (active.length === 0) {
    const allCards = [
      {
        id: "weather",
        name: "Weather (NWS)",
        summary:
          "Current conditions, 24-hour hourly forecast, 7-day outlook, and active NWS alerts.",
      },
      ...SERVICES,
    ];
    return (
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-base font-semibold text-zinc-100">
                Dashboard shell is up and running
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Nothing is connected yet. Add a service or weather location in
                Settings and its card appears here.
              </p>
            </div>
            <Link
              href="/settings"
              className="w-fit shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-zinc-950 transition-colors hover:bg-amber-400"
            >
              Open settings
            </Link>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {allCards.map((service) => (
            <Card key={service.id} title={service.name}>
              <div className="space-y-3">
                <p className="text-sm text-zinc-400">{service.summary}</p>
                <p className="flex items-center gap-1.5 border-t border-zinc-800/80 pt-3 text-xs text-zinc-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                  Not configured
                </p>
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const requestHeaders = await headers();
  const defaultLinkMode = defaultLinkModeForHost(
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host"),
  );

  const hasLivePanels =
    enabled("unraid") || enabled("workhorse") || enabled("studio");
  const tiles: DashboardTileSlot[] = [];

  if (weatherEnabled) {
    tiles.push({
      id: "weather",
      content: (
        <Suspense fallback={<CardSkeleton compact title="Weather" />}>
          <WeatherCard />
        </Suspense>
      ),
    });
  }
  if (enabled("unraid")) {
    tiles.push({
      id: "unraid",
      content: (
        <Suspense fallback={<CardSkeleton compact title="Unraid" />}>
          <UnraidCard />
        </Suspense>
      ),
    });
  }
  if (enabled("workhorse")) {
    tiles.push({
      id: "workhorse",
      content: (
        <Suspense fallback={<CardSkeleton compact title="Workhorse" />}>
          <WorkhorseCard />
        </Suspense>
      ),
    });
  }
  if (enabled("studio")) {
    tiles.push({
      id: "studio",
      content: (
        <Suspense fallback={<CardSkeleton compact title="Studio" />}>
          <StudioCard />
        </Suspense>
      ),
    });
  }
  if (enabled("tautulli")) {
    tiles.push(
      {
        id: "tautulli-now-playing",
        content: (
          <Suspense fallback={<CardSkeleton title="Plex — Now Playing" />}>
            <TautulliNowPlayingCard />
          </Suspense>
        ),
      },
      {
        id: "tautulli-recently-added",
        content: (
          <Suspense fallback={<CardSkeleton title="Plex — Recently Added" />}>
            <TautulliRecentlyAddedCard />
          </Suspense>
        ),
      },
    );
  }
  if (enabled("sabnzbd")) {
    tiles.push({
      id: "sabnzbd",
      content: (
        <Suspense fallback={<CardSkeleton title="SABnzbd — Queue" />}>
          <SabnzbdCard />
        </Suspense>
      ),
    });
  }
  if (enabled("seerr")) {
    tiles.push({
      id: "seerr",
      content: (
        <Suspense fallback={<CardSkeleton title="Seerr — Pending Requests" />}>
          <SeerrCard />
        </Suspense>
      ),
    });
  }
  if (enabled("radarr")) {
    tiles.push({
      id: "radarr",
      content: (
        <Suspense fallback={<CardSkeleton title="Radarr" />}>
          <RadarrCard />
        </Suspense>
      ),
    });
  }
  if (enabled("sonarr")) {
    tiles.push({
      id: "sonarr",
      content: (
        <Suspense fallback={<CardSkeleton title="Sonarr" />}>
          <SonarrCard />
        </Suspense>
      ),
    });
  }
  if (enabled("housewatcher")) {
    tiles.push({
      id: "housewatcher",
      content: (
        <Suspense fallback={<CardSkeleton title="House Watcher" />}>
          <HouseWatcherCard />
        </Suspense>
      ),
    });
  }
  if (enabled("t3code")) {
    tiles.push({
      id: "t3code",
      content: (
        <Suspense fallback={<CardSkeleton title="T3 Code" />}>
          <T3CodeCard />
        </Suspense>
      ),
    });
  }

  return (
    <div className="space-y-4">
      <DashboardBoard
        services={active}
        autoRefresh={hasLivePanels}
        defaultLinkMode={defaultLinkMode}
        tiles={tiles}
      />

      {inactiveNames.length > 0 && (
        <p className="text-xs text-zinc-500">
          Not configured: {inactiveNames.join(", ")}.{" "}
          <Link
            href="/settings"
            className="underline underline-offset-2 hover:text-zinc-300"
          >
            Add in settings
          </Link>
        </p>
      )}
    </div>
  );
}
