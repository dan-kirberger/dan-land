import { getBuildInfo } from "@/lib/build-info";
import { serviceConfig } from "@/lib/config/services";
import { weatherConfig } from "@/lib/config/weather";
import { SERVICE_IDS } from "@/lib/integrations/services";

export const dynamic = "force-dynamic";

// Docker's HEALTHCHECK: is *this app* up? Deliberately doesn't contact the
// services, so Radarr being down can't mark dan-land unhealthy. For that, see
// /api/status.
export async function GET() {
  const { version, commit } = getBuildInfo();

  return Response.json(
    {
      status: "ok",
      version,
      commit,
      integrations: {
        ...Object.fromEntries(
          SERVICE_IDS.map((id) => [id, serviceConfig(id) !== null]),
        ),
        weather: weatherConfig() !== null,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
