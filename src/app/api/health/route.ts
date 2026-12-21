import { getBuildInfo } from "@/lib/build-info";
import { radarrEnabled } from "@/lib/integrations/radarr/client";
import { sabnzbdEnabled } from "@/lib/integrations/sabnzbd/client";
import { seerrEnabled } from "@/lib/integrations/seerr/client";
import { sonarrEnabled } from "@/lib/integrations/sonarr/client";
import { tautulliEnabled } from "@/lib/integrations/tautulli/client";

export const dynamic = "force-dynamic";

export async function GET() {
  const { version, commit } = getBuildInfo();

  return Response.json(
    {
      status: "ok",
      version,
      commit,
      integrations: {
        tautulli: tautulliEnabled(),
        sabnzbd: sabnzbdEnabled(),
        radarr: radarrEnabled(),
        sonarr: sonarrEnabled(),
        seerr: seerrEnabled(),
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
