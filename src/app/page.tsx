import Link from "next/link";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Card, CardSkeleton } from "@/components/cards/Card";
import { HouseWatcherCard } from "@/components/cards/HouseWatcherCard";
import { StudioCard } from "@/components/cards/StudioCard";
import { WorkhorseCard } from "@/components/cards/WorkhorseCard";
import { SabnzbdCard } from "@/components/cards/SabnzbdCard";
import { TautulliNowPlayingCard } from "@/components/cards/TautulliNowPlayingCard";
import { TautulliRecentlyAddedCard } from "@/components/cards/TautulliRecentlyAddedCard";
import { RadarrCard } from "@/components/cards/RadarrCard";
import { SonarrCard } from "@/components/cards/SonarrCard";
import { SeerrCard } from "@/components/cards/SeerrCard";
import { StatusStrip } from "@/components/StatusStrip";
import { missingEnvVar, serviceConfig } from "@/lib/config/services";
import { SERVICES, type ServiceId } from "@/lib/integrations/services";

// Live homelab data — never prerender
export const dynamic = "force-dynamic";

export default function Dashboard() {
  // Half-configured services count: the strip explains what's missing
  const active = SERVICES.filter(
    ({ id }) => serviceConfig(id) || missingEnvVar(id),
  );
  const inactive = SERVICES.filter((s) => !active.includes(s));
  const enabled = (id: ServiceId) => serviceConfig(id) !== null;

  if (active.length === 0) {
    return (
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-base font-semibold text-zinc-100">
                Dashboard shell is up and running
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                Nothing is connected yet. Add a service in Settings and its
                card appears here.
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
          {SERVICES.map((service) => (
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

          <Card title="Unraid System">
            <div className="space-y-3">
              <p className="text-sm text-zinc-400">
                Array health, disk temperatures, CPU/RAM load, and Docker
                container status.
              </p>
              <div className="flex items-center justify-between border-t border-zinc-800/80 pt-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-amber-400/80">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500/80" />
                  Planned next
                </span>
                <span className="font-mono text-[11px] text-zinc-500">
                  issue #3
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  const showWorkhorse = enabled("workhorse");
  const showStudio = enabled("studio");
  const hasCompactPanels = showWorkhorse || showStudio;
  const hasMainCards =
    enabled("tautulli") ||
    enabled("sabnzbd") ||
    enabled("seerr") ||
    enabled("radarr") ||
    enabled("sonarr") ||
    enabled("housewatcher");

  return (
    <div className="space-y-4">
      {/* GPU load and print progress go stale quickly */}
      {hasCompactPanels && <AutoRefresh />}
      <StatusStrip services={active.map(({ id, name }) => ({ id, name }))} />

      {hasCompactPanels && (
        <div
          className={`grid grid-cols-1 gap-4 ${
            showWorkhorse && showStudio ? "md:grid-cols-2" : ""
          }`}
        >
          {showWorkhorse && (
            <Suspense fallback={<CardSkeleton compact title="Workhorse" />}>
              <WorkhorseCard />
            </Suspense>
          )}
          {showStudio && (
            <Suspense fallback={<CardSkeleton compact title="Studio" />}>
              <StudioCard />
            </Suspense>
          )}
        </div>
      )}

      {hasMainCards && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {enabled("tautulli") && (
            <>
              <Suspense fallback={<CardSkeleton title="Plex — Now Playing" />}>
                <TautulliNowPlayingCard />
              </Suspense>
              <Suspense
                fallback={<CardSkeleton title="Plex — Recently Added" />}
              >
                <TautulliRecentlyAddedCard />
              </Suspense>
            </>
          )}
          {enabled("sabnzbd") && (
            <Suspense fallback={<CardSkeleton title="SABnzbd — Queue" />}>
              <SabnzbdCard />
            </Suspense>
          )}
          {enabled("seerr") && (
            <Suspense
              fallback={<CardSkeleton title="Seerr — Pending Requests" />}
            >
              <SeerrCard />
            </Suspense>
          )}
          {enabled("radarr") && (
            <Suspense fallback={<CardSkeleton title="Radarr" />}>
              <RadarrCard />
            </Suspense>
          )}
          {enabled("sonarr") && (
            <Suspense fallback={<CardSkeleton title="Sonarr" />}>
              <SonarrCard />
            </Suspense>
          )}
          {enabled("housewatcher") && (
            <Suspense fallback={<CardSkeleton title="House Watcher" />}>
              <HouseWatcherCard />
            </Suspense>
          )}
        </div>
      )}

      {inactive.length > 0 && (
        <p className="text-xs text-zinc-500">
          Not configured: {inactive.map((s) => s.name).join(", ")}.{" "}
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
