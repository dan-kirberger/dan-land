import { buildFeed } from "@/lib/feed/build";
import { getUpcomingMovies } from "@/lib/integrations/radarr/client";
import { getSabQueue } from "@/lib/integrations/sabnzbd/client";
import { getPendingRequests } from "@/lib/integrations/seerr/client";
import { getUpcomingEpisodes } from "@/lib/integrations/sonarr/client";
import { getPrinterStatuses } from "@/lib/integrations/studio/client";
import {
  getActivity,
  getRecentlyAdded,
} from "@/lib/integrations/tautulli/client";
import { getUnraidStatus } from "@/lib/integrations/unraid/client";
import { getWorkhorseStatus } from "@/lib/integrations/workhorse/client";

export const dynamic = "force-dynamic";

/** The whole dashboard as JSON, for the Android TV app. No service URLs or keys. */
export async function GET() {
  const [
    activity,
    unraid,
    workhorse,
    printers,
    downloads,
    movies,
    episodes,
    requests,
    recent,
  ] = await Promise.all([
    getActivity(),
    getUnraidStatus(),
    getWorkhorseStatus(),
    getPrinterStatuses(),
    getSabQueue(),
    getUpcomingMovies(),
    getUpcomingEpisodes(),
    getPendingRequests(),
    getRecentlyAdded(),
  ]);

  const feed = buildFeed(
    {
      activity,
      unraid,
      workhorse,
      printers,
      downloads,
      movies,
      episodes,
      requests,
      recent,
    },
    new Date(),
  );
  return Response.json(feed, { headers: { "Cache-Control": "no-store" } });
}
