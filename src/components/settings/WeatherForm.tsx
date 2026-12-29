"use client";

import { useState, useTransition } from "react";
import {
  removeWeather,
  saveWeather,
  testWeather,
  type SettingsResult,
} from "@/app/settings/actions";
import { useLiveStatus } from "@/components/useLiveStatus";
import type { WeatherSettings } from "@/lib/config/weather";
import type { CheckResult } from "@/lib/integrations/types";
import { button, input } from "./styles";

export function WeatherForm({ saved }: { saved: WeatherSettings }) {
  const { services, refresh } = useLiveStatus();
  const [location, setLocation] = useState(saved.location);
  const [label, setLabel] = useState(saved.label);
  const [result, setResult] = useState<SettingsResult | null>(null);
  const [busy, setBusy] = useState("");
  const [pending, startTransition] = useTransition();

  const live = services?.find((s) => s.id === "weather")?.check ?? null;
  const configured = saved.location !== "";
  const draft = { location, label };

  function run(
    statusText: string,
    action: () => Promise<SettingsResult>,
    onSaved?: () => void,
  ) {
    setBusy(statusText);
    setResult(null);
    startTransition(async () => {
      let next: SettingsResult;
      try {
        next = await action();
      } catch {
        next = {
          error:
            "That didn't go through. dan-land may have restarted or updated: reload and try again.",
        };
      }
      startTransition(() => {
        setResult(next);
        if ("saved" in next && next.saved) {
          onSaved?.();
          refresh();
        }
      });
    });
  }

  return (
    <form
      aria-label="Weather (National Weather Service)"
      onSubmit={(e) => {
        e.preventDefault();
        run("Saving…", () => saveWeather(draft));
      }}
      className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-4"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-semibold text-zinc-100">
            Weather (National Weather Service)
          </h2>
          <p className="text-xs text-zinc-500">
            Current conditions, 24-hour hourly, 7-day forecast, and active NWS
            alerts. Free US API, no key needed.
          </p>
        </div>
        <LiveBadge configured={configured} live={live} />
      </header>

      {saved.envManaged && (
        <p className="rounded-lg bg-zinc-800/60 px-3 py-2 text-xs text-zinc-400">
          These come from this container&apos;s environment variables. Clear{" "}
          <code className="font-mono text-zinc-300">WEATHER_LOCATION</code> and{" "}
          <code className="font-mono text-zinc-300">WEATHER_LABEL</code> there
          to edit them here.
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="block text-sm text-zinc-300">
            US ZIP code or coordinates
          </span>
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setResult(null);
            }}
            placeholder="64106 or 39.0997, -94.5786"
            disabled={saved.envManaged}
            className={input}
          />
          <span className="block text-xs text-zinc-500">
            5-digit US ZIP code (resolved to coordinates once on save) or
            latitude, longitude for api.weather.gov.
          </span>
        </label>

        <label className="block space-y-1.5">
          <span className="block text-sm text-zinc-300">
            Location label (optional)
          </span>
          <input
            type="text"
            autoComplete="off"
            value={label}
            onChange={(e) => {
              setLabel(e.target.value);
              setResult(null);
            }}
            placeholder="Leave blank for NWS city & state"
            disabled={saved.envManaged}
            className={input}
          />
          <span className="block text-xs text-zinc-500">
            Shown on the web dashboard and Android TV app.
          </span>
        </label>
      </div>

      <div aria-live="polite">
        {pending ? (
          <p className="text-sm text-zinc-400">{busy}</p>
        ) : (
          result && <ResultMessage result={result} />
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {!saved.envManaged && (
          <button type="submit" disabled={pending} className={button.primary}>
            Save
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => run("Testing…", () => testWeather(draft))}
          className={button.secondary}
        >
          Test
        </button>
        {configured && !saved.envManaged && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!confirm("Remove the saved Weather location?")) return;
              run(
                "Removing…",
                () => removeWeather(),
                () => {
                  setLocation("");
                  setLabel("");
                },
              );
            }}
            className={`${button.quiet} ml-auto`}
          >
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

function LiveBadge({
  configured,
  live,
}: {
  configured: boolean;
  live: CheckResult | null;
}) {
  const [dot, text, label] = !configured
    ? ["bg-zinc-600", "text-zinc-500", "Not configured"]
    : live === null
      ? ["animate-pulse bg-zinc-600", "text-zinc-500", "Checking…"]
      : live.ok
        ? ["bg-emerald-400", "text-emerald-300", "Connected"]
        : ["bg-red-400", "text-red-300", `Not working: ${live.label}`];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function ResultMessage({ result }: { result: SettingsResult }) {
  if ("error" in result) {
    return <p className="text-sm text-red-300">{result.error}</p>;
  }
  const { saved, check } = result;
  if (!check) return <p className="text-sm text-zinc-300">Saved.</p>;
  if (check.ok) {
    return (
      <p className="text-sm text-emerald-300">
        {saved ? "Saved and connected" : "Connected"}
        {check.version && ` — ${check.version}`} ({check.latencyMs} ms).
      </p>
    );
  }
  return (
    <p className="text-sm text-red-300">
      {saved && "Saved, but NWS couldn't be reached. "}
      {check.message}
    </p>
  );
}
