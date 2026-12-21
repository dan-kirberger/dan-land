import { Suspense } from "react";
import { Card, CardSkeleton } from "@/components/cards/Card";
import { SabnzbdCard } from "@/components/cards/SabnzbdCard";
import { TautulliNowPlayingCard } from "@/components/cards/TautulliNowPlayingCard";
import { TautulliRecentlyAddedCard } from "@/components/cards/TautulliRecentlyAddedCard";
import { RadarrCard } from "@/components/cards/RadarrCard";
import { SonarrCard } from "@/components/cards/SonarrCard";
import { SeerrCard } from "@/components/cards/SeerrCard";
import { sabnzbdEnabled } from "@/lib/integrations/sabnzbd/client";
import { tautulliEnabled } from "@/lib/integrations/tautulli/client";
import { radarrEnabled } from "@/lib/integrations/radarr/client";
import { sonarrEnabled } from "@/lib/integrations/sonarr/client";
import { seerrEnabled } from "@/lib/integrations/seerr/client";

// Live homelab data — never prerender
export const dynamic = "force-dynamic";

interface IntegrationSlot {
  id: string;
  name: string;
  summary: string;
  envVars: [string, string];
  enabled: boolean;
}

export default function Dashboard() {
  const slots: IntegrationSlot[] = [
    {
      id: "tautulli",
      name: "Plex (via Tautulli)",
      summary: "Now playing streams, transcodes, and recently added media.",
      envVars: ["TAUTULLI_URL", "TAUTULLI_API_KEY"],
      enabled: tautulliEnabled(),
    },
    {
      id: "sabnzbd",
      name: "SABnzbd",
      summary: "Active download queue, speed, and remaining time.",
      envVars: ["SABNZBD_URL", "SABNZBD_API_KEY"],
      enabled: sabnzbdEnabled(),
    },
    {
      id: "seerr",
      name: "Seerr",
      summary: "Pending movie and TV requests waiting on approval.",
      envVars: ["SEERR_URL", "SEERR_API_KEY"],
      enabled: seerrEnabled(),
    },
    {
      id: "radarr",
      name: "Radarr",
      summary: "Movie queue and upcoming cinema/digital releases.",
      envVars: ["RADARR_URL", "RADARR_API_KEY"],
      enabled: radarrEnabled(),
    },
    {
      id: "sonarr",
      name: "Sonarr",
      summary: "Episode download queue and upcoming TV airings.",
      envVars: ["SONARR_URL", "SONARR_API_KEY"],
      enabled: sonarrEnabled(),
    },
  ];

  const configuredCount = slots.filter((s) => s.enabled).length;
  const unconfigured = slots.filter((s) => !s.enabled);

  if (configuredCount === 0) {
    return (
      <div className="space-y-6">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-base font-semibold text-zinc-100">
                Dashboard shell is up and running
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                No integrations are wired up yet. Add any service&apos;s URL and
                API key in the Unraid container template (or{" "}
                <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-xs text-zinc-200">
                  .env.local
                </code>
                ) to light up its live card automatically.
              </p>
            </div>
            <span className="w-fit shrink-0 rounded-full border border-zinc-700 bg-zinc-800/80 px-3 py-1 font-mono text-xs text-zinc-300">
              0 / {slots.length} connected
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {slots.map((slot) => (
            <Card key={slot.id} title={slot.name}>
              <div className="space-y-3">
                <p className="text-sm text-zinc-400">{slot.summary}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                    Not configured
                  </span>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-zinc-400">
                    {slot.envVars.map((envVar) => (
                      <code
                        key={envVar}
                        className="rounded border border-zinc-800 bg-zinc-950/80 px-1.5 py-0.5"
                      >
                        {envVar}
                      </code>
                    ))}
                  </div>
                </div>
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>
          {configuredCount} of {slots.length} integrations configured
        </span>
        {unconfigured.length > 0 && (
          <span>
            Unconfigured: {unconfigured.map((s) => s.name).join(", ")}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Suspense fallback={<CardSkeleton title="Plex — Now Playing" />}>
          <TautulliNowPlayingCard />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Plex — Recently Added" />}>
          <TautulliRecentlyAddedCard />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="SABnzbd — Queue" />}>
          <SabnzbdCard />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Seerr — Pending Requests" />}>
          <SeerrCard />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Radarr" />}>
          <RadarrCard />
        </Suspense>
        <Suspense fallback={<CardSkeleton title="Sonarr" />}>
          <SonarrCard />
        </Suspense>
      </div>
    </div>
  );
}
