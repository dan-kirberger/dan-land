import Link from "next/link";
import type { Metadata } from "next";
import { WeatherIcon } from "@/components/weather/WeatherIcon";
import { getWeatherForecast } from "@/lib/integrations/weather/client";
import type {
  DailyForecast,
  HourlyForecast,
  WeatherAlert,
  WeatherForecast,
} from "@/lib/integrations/weather/types";

export const metadata: Metadata = { title: "Weather · dan-land" };
export const dynamic = "force-dynamic";

export default async function WeatherPage() {
  const result = await getWeatherForecast();

  if (result.status === "disabled") {
    return (
      <div className="space-y-4">
        <BackBar />
        <section className="mx-auto max-w-md space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h1 className="text-lg font-semibold">Weather isn&apos;t set up yet</h1>
          <p className="text-sm text-zinc-400">
            Add your US ZIP code (or latitude, longitude) in Settings to load
            current conditions, hourly forecasts, and 7-day outlooks from the
            National Weather Service.
          </p>
          <Link
            href="/settings"
            className="inline-block rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-zinc-950 transition-colors hover:bg-amber-400"
          >
            Open settings
          </Link>
        </section>
      </div>
    );
  }

  if (result.status === "unreachable") {
    return (
      <div className="space-y-4">
        <BackBar />
        <section className="rounded-xl border border-red-500/30 bg-red-500/10 p-5">
          <h1 className="text-base font-semibold text-red-200">
            Couldn&apos;t load the forecast
          </h1>
          <p className="mt-1 text-sm text-red-200/80">{result.error}</p>
        </section>
      </div>
    );
  }

  return <ForecastDetails forecast={result.data} />;
}

function BackBar({ right }: { right?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
      >
        ← Dashboard
      </Link>
      {right && <span className="text-zinc-500">{right}</span>}
    </div>
  );
}

function ForecastDetails({ forecast }: { forecast: WeatherForecast }) {
  const { location, current, alerts, hourly, daily } = forecast;
  const tz = location.timeZone;
  const stationMeta = [
    location.stationId && `Station ${location.stationId}`,
    location.office && `NWS ${location.office}`,
    current.observedAt && `Observed ${formatClock(current.observedAt, tz)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  const allTemps = daily.flatMap((d) =>
    [d.highF, d.lowF].filter((t): t is number => t !== undefined),
  );
  const weekMin = allTemps.length > 0 ? Math.min(...allTemps) : 0;
  const weekMax = allTemps.length > 0 ? Math.max(...allTemps) : 100;

  return (
    <div className="space-y-5">
      <BackBar right={stationMeta || undefined} />

      {alerts.length > 0 && (
        <section aria-label="Active weather alerts" className="space-y-2.5">
          {alerts.map((alert) => (
            <AlertBanner key={alert.id} alert={alert} timeZone={tz} />
          ))}
        </section>
      )}

      {/* Current conditions hero */}
      <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <WeatherIcon icon={current.icon} className="h-16 w-16 shrink-0" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                {location.name}
              </p>
              <div className="mt-0.5 flex items-baseline gap-3">
                <h1 className="text-5xl font-bold tabular-nums tracking-tight text-zinc-100">
                  {current.tempF}°F
                </h1>
                <span className="text-lg text-zinc-300">{current.condition}</span>
              </div>
              <p className="mt-1 text-sm text-zinc-400">
                {[
                  current.highF !== undefined && `High ${current.highF}°`,
                  current.lowF !== undefined && `Low ${current.lowF}°`,
                  current.feelsLikeF !== undefined &&
                    `Feels like ${current.feelsLikeF}°`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 border-t border-zinc-800/80 pt-4 text-xs sm:grid-cols-3 md:border-t-0 md:pt-0">
            <Metric
              label="Wind"
              value={
                current.windSpeedMph !== undefined
                  ? [
                      `${current.windSpeedMph} mph`,
                      current.windDirection,
                      current.windGustMph !== undefined &&
                        current.windGustMph > current.windSpeedMph &&
                        `(gusts ${current.windGustMph})`,
                    ]
                      .filter(Boolean)
                      .join(" ")
                  : "—"
              }
            />
            <Metric
              label="Humidity"
              value={
                current.humidityPercent !== undefined
                  ? `${current.humidityPercent}%`
                  : "—"
              }
            />
            <Metric
              label="Precipitation"
              value={
                current.precipChance !== undefined
                  ? `${current.precipChance}%`
                  : "—"
              }
            />
            <Metric
              label="Dewpoint"
              value={
                current.dewpointF !== undefined ? `${current.dewpointF}°F` : "—"
              }
            />
            <Metric
              label="Pressure"
              value={
                current.pressureInHg !== undefined
                  ? `${current.pressureInHg.toFixed(2)} inHg`
                  : "—"
              }
            />
            <Metric
              label="Visibility"
              value={
                current.visibilityMiles !== undefined
                  ? `${current.visibilityMiles} mi`
                  : "—"
              }
            />
          </dl>
        </div>
      </section>

      {/* Hourly forecast */}
      {hourly.length > 0 && (
        <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Hourly Forecast
            </h2>
            <span className="text-xs text-zinc-500">Next {hourly.length} hours</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-2">
            {hourly.map((hour, index) => (
              <HourlyTile
                key={hour.startTime}
                hour={hour}
                isNow={index === 0}
                timeZone={tz}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7-day forecast */}
      {daily.length > 0 && (
        <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
              7-Day Forecast
            </h2>
            <span className="text-xs text-zinc-500">
              Select a day for NWS details
            </span>
          </div>
          <div className="divide-y divide-zinc-800/80">
            {daily.map((day, index) => (
              <DailyRow
                key={day.id}
                day={day}
                weekMin={weekMin}
                weekMax={weekMax}
                defaultOpen={index === 0}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-zinc-500">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums text-zinc-200">{value}</dd>
    </div>
  );
}

function AlertBanner({
  alert,
  timeZone,
}: {
  alert: WeatherAlert;
  timeZone?: string;
}) {
  const severe = alert.severity === "extreme" || alert.severity === "severe";
  return (
    <details
      className={`rounded-xl border p-4 ${
        severe
          ? "border-red-500/40 bg-red-500/10 text-red-100"
          : "border-amber-500/40 bg-amber-500/10 text-amber-100"
      }`}
    >
      <summary className="cursor-pointer list-none">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase ${
                severe
                  ? "bg-red-500/30 text-red-200"
                  : "bg-amber-500/25 text-amber-200"
              }`}
            >
              {alert.event}
            </span>
            <span className="text-sm font-medium">{alert.headline}</span>
          </div>
          {alert.expires && (
            <span className="text-xs opacity-75">
              Until {formatDateTime(alert.expires, timeZone)}
            </span>
          )}
        </div>
      </summary>
      <div className="mt-3 space-y-2 border-t border-current/15 pt-3 text-xs leading-relaxed opacity-90">
        {alert.description && (
          <p className="whitespace-pre-line">{alert.description}</p>
        )}
        {alert.instruction && (
          <p className="whitespace-pre-line font-medium">{alert.instruction}</p>
        )}
      </div>
    </details>
  );
}

function HourlyTile({
  hour,
  isNow,
  timeZone,
}: {
  hour: HourlyForecast;
  isNow: boolean;
  timeZone?: string;
}) {
  return (
    <div className="flex w-24 shrink-0 flex-col items-center rounded-lg border border-zinc-800/80 bg-zinc-950/50 px-2.5 py-3 text-center">
      <span className="text-xs font-medium text-zinc-400">
        {isNow ? "Now" : formatHour(hour.startTime, timeZone)}
      </span>
      <WeatherIcon icon={hour.icon} className="my-2 h-8 w-8" />
      <span className="text-base font-semibold tabular-nums text-zinc-100">
        {hour.tempF}°
      </span>
      <span
        className={`mt-1 text-[11px] tabular-nums ${
          hour.precipChance && hour.precipChance > 0
            ? "text-sky-400"
            : "text-zinc-600"
        }`}
      >
        {hour.precipChance !== undefined ? `${hour.precipChance}% precip` : "—"}
      </span>
      {hour.windSpeed && (
        <span className="mt-0.5 truncate text-[11px] text-zinc-500">
          {hour.windSpeed} {hour.windDirection}
        </span>
      )}
    </div>
  );
}

function DailyRow({
  day,
  weekMin,
  weekMax,
  defaultOpen,
}: {
  day: DailyForecast;
  weekMin: number;
  weekMax: number;
  defaultOpen: boolean;
}) {
  const span = Math.max(1, weekMax - weekMin);
  const low = day.lowF ?? day.highF ?? weekMin;
  const high = day.highF ?? day.lowF ?? weekMax;
  const leftPct = ((low - weekMin) / span) * 100;
  const widthPct = Math.max(8, ((high - low) / span) * 100);

  return (
    <details open={defaultOpen} className="group py-3 first:pt-1 last:pb-1">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[9rem_2.25rem_minmax(0,1fr)_4rem_11rem]">
        <div>
          <span className="block text-sm font-medium text-zinc-100">
            {day.name}
          </span>
          <span className="block text-xs text-zinc-500">
            {formatShortDate(day.date)}
          </span>
        </div>

        <WeatherIcon icon={day.icon} className="hidden h-7 w-7 sm:block" />

        <div className="hidden min-w-0 sm:block">
          <span className="block truncate text-sm text-zinc-300">
            {day.condition}
          </span>
          {day.windSummary && (
            <span className="block truncate text-xs text-zinc-500">
              Wind {day.windSummary}
            </span>
          )}
        </div>

        <span
          className={`hidden text-right text-xs tabular-nums sm:block ${
            day.precipChance && day.precipChance > 0
              ? "text-sky-400"
              : "text-zinc-600"
          }`}
        >
          {day.precipChance !== undefined && day.precipChance > 0
            ? `${day.precipChance}%`
            : "—"}
        </span>

        <div className="flex items-center justify-end gap-2 tabular-nums">
          <span className="w-8 text-right text-sm text-zinc-400">
            {day.lowF !== undefined ? `${day.lowF}°` : "—"}
          </span>
          <div className="relative hidden h-1.5 w-20 overflow-hidden rounded-full bg-zinc-800 sm:block">
            <div
              className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky-400 to-amber-400"
              style={{
                left: `${leftPct}%`,
                width: `${Math.min(100 - leftPct, widthPct)}%`,
              }}
            />
          </div>
          <span className="w-8 text-right text-sm font-semibold text-zinc-100">
            {day.highF !== undefined ? `${day.highF}°` : "—"}
          </span>
        </div>
      </summary>

      <div className="mt-3 grid grid-cols-1 gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-3.5 text-xs md:grid-cols-2">
        {day.day && (
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-amber-300">
                {day.day.name} · High {day.day.tempF}°
              </span>
              <span className="text-zinc-500">
                {[
                  day.day.windSpeed &&
                    `${day.day.windSpeed} ${day.day.windDirection}`.trim(),
                  day.day.precipChance !== undefined &&
                    day.day.precipChance > 0 &&
                    `${day.day.precipChance}% precip`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <p className="leading-relaxed text-zinc-300">
              {day.day.detailedForecast}
            </p>
          </div>
        )}
        {day.night && (
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-sky-300">
                {day.night.name} · Low {day.night.tempF}°
              </span>
              <span className="text-zinc-500">
                {[
                  day.night.windSpeed &&
                    `${day.night.windSpeed} ${day.night.windDirection}`.trim(),
                  day.night.precipChance !== undefined &&
                    day.night.precipChance > 0 &&
                    `${day.night.precipChance}% precip`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <p className="leading-relaxed text-zinc-300">
              {day.night.detailedForecast}
            </p>
          </div>
        )}
      </div>
    </details>
  );
}

function formatHour(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

function formatClock(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

function formatDateTime(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

function formatShortDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
