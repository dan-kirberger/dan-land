import { serviceWebUrl } from "@/lib/config/services";
import { getPrinterStatus } from "@/lib/integrations/studio/client";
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

export async function PrinterCard() {
  const result = await getPrinterStatus();
  if (result.status === "disabled") return null;

  const studio = serviceWebUrl("studio");
  return (
    <Card title="3D Printer" href={studio && `${studio}/#/printer`}>
      {result.status === "unreachable" ? (
        <CardMessage>{result.error}</CardMessage>
      ) : !result.data.online ? (
        <CardMessage>{result.data.reason}</CardMessage>
      ) : (
        <PrinterDetails printer={result.data} />
      )}
    </Card>
  );
}

function PrinterDetails({
  printer,
}: {
  printer: Extract<PrinterStatus, { online: true }>;
}) {
  const { state, remainingMin, layer, alertCount } = printer;
  const tone = TONE[state];
  const active = state === "printing" || state === "paused";
  const progress = [
    `${printer.percentage}%`,
    remainingMin !== undefined && `${duration(remainingMin)} left`,
    layer && `layer ${layer}`,
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className={`inline-flex items-center gap-2 ${tone.text}`}>
          <span className={`h-2 w-2 rounded-full ${tone.dot}`} />
          {printer.stage}
        </span>
        <span className="text-xs text-zinc-500">{printer.name}</span>
      </div>

      {state !== "idle" && (
        <div>
          {printer.jobName && (
            <p className="truncate font-medium text-zinc-100">
              {printer.jobName}
            </p>
          )}
          {active && (
            <>
              <p className="mt-1 text-xs text-zinc-500">
                {progress.join(" · ")}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded bg-zinc-800">
                <div
                  className={`h-full ${tone.bar}`}
                  style={{ width: `${printer.percentage}%` }}
                />
              </div>
            </>
          )}
        </div>
      )}

      {printer.temps.length > 0 && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {printer.temps.map((t) => (
            <div key={t.label} className="flex gap-1.5">
              <dt className="text-zinc-500">{t.label}</dt>
              <dd className="tabular-nums text-zinc-300">
                {t.actual}
                {t.target !== undefined && ` / ${t.target}`}°C
              </dd>
            </div>
          ))}
        </dl>
      )}

      {alertCount > 0 && (
        <p className="text-xs text-amber-300">
          {alertCount === 1 ? "1 printer alert" : `${alertCount} printer alerts`}
          . Open Studio for the code.
        </p>
      )}
    </div>
  );
}

function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
