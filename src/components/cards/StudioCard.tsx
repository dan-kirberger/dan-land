import { serviceWebLinks } from "@/lib/config/services";
import { getPrinterStatuses } from "@/lib/integrations/studio/client";
import type {
  PrinterState,
  PrinterStatus,
} from "@/lib/integrations/studio/types";
import { Card, CardMessage } from "./Card";

const TONE: Record<PrinterState, { dot: string; text: string; bar: string }> = {
  printing: {
    dot: "bg-emerald-400",
    text: "text-emerald-300",
    bar: "bg-amber-500",
  },
  paused: { dot: "bg-amber-400", text: "text-amber-300", bar: "bg-amber-500" },
  finished: {
    dot: "bg-emerald-400",
    text: "text-emerald-300",
    bar: "bg-emerald-500",
  },
  failed: { dot: "bg-red-400", text: "text-red-300", bar: "bg-red-500" },
  idle: { dot: "bg-zinc-500", text: "text-zinc-300", bar: "bg-zinc-600" },
};

export async function StudioCard() {
  const result = await getPrinterStatuses();
  if (result.status === "disabled") return null;

  const studioLinks = serviceWebLinks("studio", "/#/printer");
  const singleName =
    result.status === "ok" && result.data.length === 1
      ? result.data[0].name
      : undefined;

  return (
    <Card
      compact
      title="Studio"
      meta={singleName}
      links={studioLinks}
    >
      {result.status === "unreachable" ? (
        <CardMessage compact>{result.error}</CardMessage>
      ) : result.data.length === 0 ? (
        <CardMessage compact>No printers configured in Studio.</CardMessage>
      ) : (
        <div
          className={`divide-y divide-zinc-800/80 ${
            result.data.length > 1
              ? "md:group-data-[size=large]/tile:grid md:group-data-[size=large]/tile:grid-cols-2 md:group-data-[size=large]/tile:gap-4 md:group-data-[size=large]/tile:divide-y-0"
              : ""
          }`}
        >
          {result.data.map((printer, i) => (
            <div
              key={printer.name || i}
              className="py-2 first:pt-0 last:pb-0 md:group-data-[size=large]/tile:py-0"
            >
              <PrinterRow
                printer={printer}
                showName={result.data.length > 1}
              />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function PrinterRow({
  printer,
  showName,
}: {
  printer: PrinterStatus;
  showName: boolean;
}) {
  if (!printer.online) {
    return (
      <div className="space-y-0.5 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-zinc-400">
            <span className="h-2 w-2 shrink-0 rounded-full bg-zinc-600" />
            Offline
          </span>
          {showName && printer.name && (
            <span className="text-zinc-500">{printer.name}</span>
          )}
        </div>
        <p className="text-zinc-500">{printer.reason}</p>
      </div>
    );
  }

  const { state, remainingMin, layer, alertCount } = printer;
  const tone = TONE[state];
  const active = state === "printing" || state === "paused";
  const progress = [
    `${printer.percentage}%`,
    remainingMin !== undefined && `${duration(remainingMin)} left`,
    layer && `L${layer}`,
  ].filter(Boolean);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
        <span className="inline-flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${tone.text}`}
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
            {printer.stage}
          </span>
          {alertCount > 0 && (
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-300">
              {alertCount === 1 ? "1 alert" : `${alertCount} alerts`}
            </span>
          )}
        </span>
        {active ? (
          <span className="shrink-0 tabular-nums text-zinc-400">
            {progress.join(" · ")}
          </span>
        ) : (
          showName &&
          printer.name && (
            <span className="text-zinc-500">{printer.name}</span>
          )
        )}
      </div>

      {state !== "idle" && (
        <div>
          <div className="flex items-baseline justify-between gap-2">
            {printer.jobName && (
              <p className="truncate text-sm font-medium text-zinc-100">
                {printer.jobName}
              </p>
            )}
            {active && showName && printer.name && (
              <span className="shrink-0 text-xs text-zinc-500">
                {printer.name}
              </span>
            )}
          </div>
          {active && (
            <div className="mt-1.5 h-1 overflow-hidden rounded bg-zinc-800">
              <div
                className={`h-full ${tone.bar}`}
                style={{ width: `${printer.percentage}%` }}
              />
            </div>
          )}
        </div>
      )}

      {printer.temps.length > 0 && (
        <dl className="flex flex-wrap gap-x-3.5 gap-y-0.5 text-[11px]">
          {printer.temps.map((t) => (
            <div key={t.label} className="flex gap-1">
              <dt className="text-zinc-500">{t.label}</dt>
              <dd className="tabular-nums text-zinc-300">
                {t.actual}
                {t.target !== undefined && `/${t.target}`}°C
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
