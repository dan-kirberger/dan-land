import { getWeatherForecast } from "@/lib/integrations/weather/client";

export const dynamic = "force-dynamic";

/** Full NWS weather forecast (current, 24h hourly, 7-day, alerts) for the TV app. */
export async function GET() {
  const result = await getWeatherForecast();
  if (result.status === "disabled") {
    return Response.json(
      { error: "Weather is not configured in dan-land settings." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (result.status === "unreachable") {
    return Response.json(
      { error: result.error },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(result.data, {
    headers: { "Cache-Control": "no-store" },
  });
}
