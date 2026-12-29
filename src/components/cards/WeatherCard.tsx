import Link from "next/link";
import { WeatherIcon } from "@/components/weather/WeatherIcon";
import { getWeatherForecast } from "@/lib/integrations/weather/client";
import type { WeatherForecast } from "@/lib/integrations/weather/types";
import { Card, CardMessage } from "./Card";

export async function WeatherCard() {
  const result = await getWeatherForecast();
  if (result.status === "disabled") return null;

  const meta =
    result.status === "ok" ? result.data.location.name : "National Weather Service";

  return (
    <Card
      compact
      title="Weather"
      meta={meta}
      action={
        <Link
          href="/weather"
          className="shrink-0 text-xs text-amber-400 transition-colors hover:text-amber-300"
        >
          Forecast →
        </Link>
      }
    >
      {result.status === "unreachable" ? (
        <CardMessage compact>{result.error}</CardMessage>
      ) : (
        <WeatherTileBody forecast={result.data} />
      )}
    </Card>
  );
}

function WeatherTileBody({ forecast }: { forecast: WeatherForecast }) {
  const { current, alerts, daily } = forecast;
  const topAlert = alerts[0];
  const highLow = [
    current.highF !== undefined && `H ${current.highF}°`,
    current.lowF !== undefined && `L ${current.lowF}°`,
  ]
    .filter(Boolean)
    .join(" · ");

  const wind =
    current.windSpeedMph !== undefined
      ? [
          `${current.windSpeedMph} mph`,
          current.windDirection,
        ]
          .filter(Boolean)
          .join(" ")
      : undefined;

  const stats = [
    current.feelsLikeF !== undefined && `Feels ${current.feelsLikeF}°`,
    wind && `Wind ${wind}`,
    current.humidityPercent !== undefined && `${current.humidityPercent}% humidity`,
    current.precipChance !== undefined &&
      current.precipChance > 0 &&
      `${current.precipChance}% precip`,
  ].filter(Boolean);

  return (
    <div className="space-y-2.5">
      {topAlert && (
        <Link
          href="/weather"
          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
            topAlert.severity === "extreme" || topAlert.severity === "severe"
              ? "border-red-500/40 bg-red-500/15 text-red-200 hover:bg-red-500/20"
              : "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/20"
          }`}
        >
          <span className="truncate font-medium">
            {topAlert.event}
            {alerts.length > 1 ? ` (+${alerts.length - 1})` : ""}
          </span>
          <span className="shrink-0 text-[11px] opacity-80">Details →</span>
        </Link>
      )}

      <Link
        href="/weather"
        className="group block rounded-lg border border-zinc-800/80 bg-zinc-950/40 px-3 py-2.5 transition-colors hover:border-zinc-700 hover:bg-zinc-800/40"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <WeatherIcon icon={current.icon} className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums tracking-tight text-zinc-100">
                  {current.tempF}°
                </span>
                <span className="truncate text-sm text-zinc-300">
                  {current.condition}
                </span>
              </div>
              {stats.length > 0 && (
                <p className="truncate text-xs text-zinc-500">
                  {stats.join(" · ")}
                </p>
              )}
            </div>
          </div>

          {highLow && (
            <div className="shrink-0 text-right">
              <span className="block text-xs font-medium tabular-nums text-zinc-300">
                {highLow}
              </span>
              <span className="mt-0.5 block text-[11px] text-zinc-500 transition-colors group-hover:text-amber-300">
                7-day &amp; hourly →
              </span>
            </div>
          )}
        </div>
      </Link>

      {daily.length > 0 && (
        <div className="hidden grid-cols-5 gap-2 border-t border-zinc-800/80 pt-2.5 group-data-[size=large]/tile:grid sm:grid-cols-7">
          {daily.slice(0, 7).map((day) => (
            <Link
              key={day.id}
              href="/weather"
              className="flex flex-col items-center rounded-lg border border-zinc-800/70 bg-zinc-950/40 px-2 py-2 text-center transition-colors hover:border-zinc-700"
            >
              <span className="text-[11px] font-medium text-zinc-400">
                {shortDayLabel(day.name)}
              </span>
              <WeatherIcon icon={day.icon} className="my-1 h-6 w-6" />
              <span className="text-xs font-medium tabular-nums text-zinc-200">
                {day.highF !== undefined ? `${day.highF}°` : "—"}
                {day.lowF !== undefined && (
                  <span className="text-zinc-500"> / {day.lowF}°</span>
                )}
              </span>
              {day.precipChance !== undefined && day.precipChance > 0 && (
                <span className="mt-0.5 text-[10px] tabular-nums text-sky-400">
                  {day.precipChance}%
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function shortDayLabel(name: string): string {
  if (name === "Today" || name === "Tonight") return name;
  return name.slice(0, 3);
}
