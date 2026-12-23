import { serviceWebLinks } from "@/lib/config/services";
import { getWorkhorseStatus } from "@/lib/integrations/workhorse/client";
import type {
  WorkhorseState,
  WorkhorseStatus,
} from "@/lib/integrations/workhorse/types";
import { Card, CardMessage } from "./Card";

const TONE: Record<
  WorkhorseState,
  { label: string; dot: string; text: string; bar: string }
> = {
  idle: {
    label: "Idle",
    dot: "bg-emerald-400",
    text: "text-emerald-300",
    bar: "bg-emerald-400",
  },
  working: {
    label: "Working",
    dot: "bg-sky-400",
    text: "text-sky-300",
    bar: "bg-sky-400",
  },
  gaming: {
    label: "Gaming",
    dot: "bg-amber-400",
    text: "text-amber-300",
    bar: "bg-amber-500",
  },
  sharing: {
    label: "Sharing",
    dot: "bg-amber-400",
    text: "text-amber-300",
    bar: "bg-amber-500",
  },
  paused: {
    label: "Paused",
    dot: "bg-red-400",
    text: "text-red-300",
    bar: "bg-zinc-500",
  },
};

export async function WorkhorseCard() {
  const result = await getWorkhorseStatus();
  if (result.status === "disabled") return null;

  const gpuName = result.status === "ok" ? result.data.gpuName : undefined;
  return (
    <Card
      compact
      title="Workhorse"
      meta={gpuName ? shortGpuName(gpuName) : undefined}
      metaTitle={gpuName}
      links={serviceWebLinks("workhorse")}
    >
      {result.status === "unreachable" ? (
        <CardMessage compact>{result.error}</CardMessage>
      ) : (
        <WorkhorseDetails status={result.data} />
      )}
    </Card>
  );
}

function WorkhorseDetails({ status }: { status: WorkhorseStatus }) {
  const tone = TONE[status.state];
  const headline = formatHeadline(status, tone.label);
  const metaParts: string[] = [];
  if (status.queued > 0) metaParts.push(`${status.queued} queued`);
  if (status.loadedModels.length > 0) {
    metaParts.push(status.loadedModels.join(", "));
  }
  if (metaParts.length === 0 && status.done > 0) {
    metaParts.push(`${status.done} done`);
  }

  const showMeters =
    status.gpuUtil !== undefined || status.vramTotalGb !== undefined;
  const vramPct =
    status.vramUsedGb !== undefined &&
    status.vramTotalGb !== undefined &&
    status.vramTotalGb > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((status.vramUsedGb / status.vramTotalGb) * 100)),
        )
      : undefined;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
        <span
          className={`inline-flex min-w-0 items-center gap-1.5 font-medium ${tone.text}`}
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
          <span className="truncate">{headline}</span>
        </span>
        <span className="shrink-0 text-zinc-500">
          {metaParts.length > 0 ? (
            metaParts.join(" · ")
          ) : status.agentOffline &&
            status.state !== "gaming" &&
            status.state !== "sharing" ? (
            <span title="Desktop agent isn't reporting, so games aren't detected">
              agent offline
            </span>
          ) : null}
        </span>
      </div>

      {showMeters ? (
        <div className="grid grid-cols-2 gap-3">
          <Meter
            label="GPU"
            value={status.gpuUtil !== undefined ? `${status.gpuUtil}%` : "—"}
            percent={status.gpuUtil ?? 0}
            barClass={
              status.gpuUtil !== undefined && status.gpuUtil >= 85
                ? "bg-amber-500"
                : tone.bar
            }
          />
          <Meter
            label="VRAM"
            value={
              status.vramUsedGb !== undefined && status.vramTotalGb !== undefined
                ? `${formatGb(status.vramUsedGb)} / ${formatGb(status.vramTotalGb)} GB`
                : "—"
            }
            title={
              status.vramOursGb !== undefined
                ? `Workhorse models: ${formatGb(status.vramOursGb)} GB`
                : undefined
            }
            percent={vramPct ?? 0}
            barClass={
              vramPct !== undefined && vramPct >= 85
                ? "bg-amber-500"
                : status.state === "working"
                  ? "bg-sky-400"
                  : "bg-zinc-400"
            }
          />
        </div>
      ) : (
        !status.ok && (
          <p className="text-xs text-zinc-500">
            No GPU reported by Workhorse.
          </p>
        )
      )}
    </div>
  );
}

function Meter({
  label,
  value,
  title,
  percent,
  barClass,
}: {
  label: string;
  value: string;
  title?: string;
  percent: number;
  barClass: string;
}) {
  return (
    <div title={title}>
      <div className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="text-zinc-500">{label}</span>
        <span className="tabular-nums text-zinc-300">{value}</span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded bg-zinc-800">
        <div
          className={`h-full ${barClass}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function formatHeadline(status: WorkhorseStatus, base: string): string {
  if (status.state === "working" && status.runningTask) {
    const elapsed =
      status.runningSeconds !== undefined
        ? ` (${formatSeconds(status.runningSeconds)})`
        : "";
    return `${base} · ${status.runningTask}${elapsed}`;
  }
  if (
    (status.state === "gaming" || status.state === "sharing") &&
    status.game
  ) {
    return `${base} · ${status.game}`;
  }
  if (
    status.state === "paused" &&
    status.pausedReason &&
    status.pausedReason !== "manual"
  ) {
    return `${base} · ${status.pausedReason}`;
  }
  return base;
}

function shortGpuName(name: string): string {
  return name.replace(/^(NVIDIA GeForce|AMD Radeon)\s+/i, "");
}

function formatGb(gb: number): string {
  return Number.isInteger(gb) ? String(gb) : gb.toFixed(1);
}

function formatSeconds(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  return mins > 0 ? `${mins}m ${seconds % 60}s` : `${seconds}s`;
}
