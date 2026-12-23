import { serviceWebLinks } from "@/lib/config/services";
import { getUnraidStatus } from "@/lib/integrations/unraid/client";
import { formatBytesPair } from "@/lib/integrations/unraid/parse";
import type {
  UnraidArrayHealth,
  UnraidDiskSummary,
  UnraidStatus,
} from "@/lib/integrations/unraid/types";
import { Card, CardMessage } from "./Card";

const TONE: Record<
  UnraidArrayHealth,
  { label: string; dot: string; text: string; bar: string }
> = {
  started: {
    label: "Array started",
    dot: "bg-emerald-400",
    text: "text-emerald-300",
    bar: "bg-emerald-400",
  },
  parity: {
    label: "Parity check",
    dot: "bg-sky-400",
    text: "text-sky-300",
    bar: "bg-sky-400",
  },
  degraded: {
    label: "Array degraded",
    dot: "bg-red-400",
    text: "text-red-300",
    bar: "bg-red-500",
  },
  stopped: {
    label: "Array stopped",
    dot: "bg-amber-400",
    text: "text-amber-300",
    bar: "bg-amber-500",
  },
};

export async function UnraidCard() {
  const result = await getUnraidStatus();
  if (result.status === "disabled") return null;

  const title = result.status === "ok" ? result.data.hostname : "Unraid";
  const version =
    result.status === "ok" && result.data.version
      ? `Unraid ${result.data.version}`
      : undefined;
  const cpuTitle =
    result.status === "ok" ? formatCpuTitle(result.data) : undefined;

  return (
    <Card
      compact
      title={title}
      meta={version}
      metaTitle={cpuTitle}
      links={serviceWebLinks("unraid")}
    >
      {result.status === "unreachable" ? (
        <CardMessage compact>{result.error}</CardMessage>
      ) : (
        <UnraidDetails status={result.data} />
      )}
    </Card>
  );
}

function UnraidDetails({ status }: { status: UnraidStatus }) {
  const tone = TONE[status.arrayHealth];
  const headline = formatHeadline(status, tone.label);
  const diskSummaryParts: string[] = [];
  if (status.disks.length > 0) {
    diskSummaryParts.push(
      status.disks.length === 1 ? "1 disk" : `${status.disks.length} disks`,
    );
  }
  if (status.hottestDiskC !== undefined) {
    diskSummaryParts.push(`max ${status.hottestDiskC}°C`);
  }

  const hasCache = status.cacheTotalBytes !== undefined;
  const cpuTitle = formatCpuTitle(status);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
        <span className="inline-flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex min-w-0 items-center gap-1.5 font-medium ${tone.text}`}
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
            <span className="truncate">{headline}</span>
          </span>
          {status.diskAlerts > 0 && (
            <span className="shrink-0 rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] text-red-300">
              {status.diskAlerts === 1
                ? "1 disk alert"
                : `${status.diskAlerts} disk alerts`}
            </span>
          )}
        </span>
        {diskSummaryParts.length > 0 && (
          <span className="shrink-0 tabular-nums text-zinc-500">
            {diskSummaryParts.join(" · ")}
          </span>
        )}
      </div>

      <div
        className={`grid grid-cols-2 gap-x-3 gap-y-2 ${
          hasCache
            ? "md:group-data-[size=large]/tile:grid-cols-4"
            : "md:group-data-[size=large]/tile:grid-cols-3"
        }`}
      >
        <Meter
          label="CPU"
          value={
            status.cpuPercent !== undefined
              ? status.cpuTempC !== undefined
                ? `${status.cpuPercent}% · ${status.cpuTempC}°C`
                : `${status.cpuPercent}%`
              : "—"
          }
          title={cpuTitle}
          percent={status.cpuPercent ?? 0}
          barClass={usageBarClass(status.cpuPercent, "bg-emerald-400")}
        />
        <Meter
          label="RAM"
          value={
            status.ramUsedBytes !== undefined &&
            status.ramTotalBytes !== undefined
              ? formatBytesPair(status.ramUsedBytes, status.ramTotalBytes)
              : status.ramPercent !== undefined
                ? `${status.ramPercent}%`
                : "—"
          }
          title={
            status.ramPercent !== undefined
              ? `${status.ramPercent}% memory in use`
              : undefined
          }
          percent={status.ramPercent ?? 0}
          barClass={usageBarClass(status.ramPercent, "bg-sky-400")}
        />
        <Meter
          label="Array"
          value={
            status.arrayUsedBytes !== undefined &&
            status.arrayTotalBytes !== undefined
              ? formatBytesPair(status.arrayUsedBytes, status.arrayTotalBytes)
              : status.arrayPercent !== undefined
                ? `${status.arrayPercent}%`
                : "—"
          }
          title={
            status.arrayPercent !== undefined
              ? `${status.arrayPercent}% of array capacity used`
              : undefined
          }
          percent={status.arrayPercent ?? 0}
          barClass={usageBarClass(status.arrayPercent, "bg-zinc-400", true)}
        />
        {hasCache && status.cacheUsedBytes !== undefined && status.cacheTotalBytes !== undefined && (
          <Meter
            label="Cache"
            value={formatBytesPair(status.cacheUsedBytes, status.cacheTotalBytes)}
            title={
              status.cachePercent !== undefined
                ? `${status.cachePercent}% of cache pool used`
                : undefined
            }
            percent={status.cachePercent ?? 0}
            barClass={usageBarClass(status.cachePercent, "bg-zinc-400", true)}
          />
        )}
      </div>

      {status.parityCheck && (
        <Meter
          label={status.parityCheck.paused ? "Parity check (paused)" : "Parity check"}
          value={[
            status.parityCheck.progress !== undefined &&
              `${status.parityCheck.progress}%`,
            status.parityCheck.speed,
          ]
            .filter(Boolean)
            .join(" · ") || "Running"}
          percent={status.parityCheck.progress ?? 0}
          barClass={status.parityCheck.paused ? "bg-amber-500" : "bg-sky-400"}
        />
      )}

      {status.gpus.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-400">
          <span className="text-zinc-500">GPU</span>
          {status.gpus.map((gpu, i) => (
            <span
              key={`${gpu.name}-${i}`}
              className="inline-flex min-w-0 items-center gap-1.5"
            >
              <span className="truncate text-zinc-300">{gpu.name}</span>
              {gpu.tempC !== undefined && (
                <span className="tabular-nums text-zinc-400">
                  {gpu.tempC}°C
                </span>
              )}
              {gpu.blacklisted && (
                <span
                  title="Bound to VFIO / passed through"
                  className="rounded bg-zinc-800 px-1 py-0.2 text-[10px] text-zinc-400"
                >
                  VFIO
                </span>
              )}
            </span>
          ))}
        </div>
      )}

      {status.disks.length > 0 && (
        <div className="hidden border-t border-zinc-800/80 pt-2 group-data-[size=large]/tile:block">
          <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2 md:grid-cols-3">
            {status.disks.map((disk) => (
              <DiskRow key={`${disk.role}-${disk.name}`} disk={disk} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function DiskRow({ disk }: { disk: UnraidDiskSummary }) {
  const dotClass = !disk.healthy
    ? "bg-red-400"
    : disk.spinning === false
      ? "bg-zinc-600"
      : "bg-emerald-400";

  return (
    <li className="space-y-1 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <span
            title={
              !disk.healthy
                ? disk.status || "Disk error"
                : disk.spinning === false
                  ? "Standby"
                  : "Active"
            }
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
          />
          <span className="truncate font-medium text-zinc-300">{disk.name}</span>
          {disk.errors > 0 && (
            <span className="shrink-0 text-red-300">
              {disk.errors} err
            </span>
          )}
        </span>
        <span className="shrink-0 tabular-nums text-zinc-500">
          {[
            disk.usedPercent !== undefined && `${disk.usedPercent}%`,
            disk.tempC !== undefined && `${disk.tempC}°C`,
            disk.spinning === false && disk.tempC === undefined && "standby",
          ]
            .filter(Boolean)
            .join(" · ") || disk.role}
        </span>
      </div>
      {disk.usedPercent !== undefined && (
        <div className="h-1 overflow-hidden rounded bg-zinc-800">
          <div
            className={`h-full ${usageBarClass(disk.usedPercent, "bg-zinc-500", true)}`}
            style={{ width: `${disk.usedPercent}%` }}
          />
        </div>
      )}
    </li>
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
        <span className="truncate tabular-nums text-zinc-300">{value}</span>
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

function usageBarClass(
  percent: number | undefined,
  base: string,
  dangerAt95 = false,
): string {
  if (percent === undefined) return base;
  if (dangerAt95 && percent >= 95) return "bg-red-500";
  if (percent >= 85) return "bg-amber-500";
  return base;
}

function formatHeadline(status: UnraidStatus, base: string): string {
  if (status.arrayHealth === "parity" && status.parityCheck) {
    const label = status.parityCheck.paused ? "Parity paused" : "Parity check";
    return status.parityCheck.progress !== undefined
      ? `${label} · ${status.parityCheck.progress}%`
      : label;
  }
  if (status.arrayHealth === "degraded" && status.arrayState !== "STARTED") {
    return `Array ${status.arrayState.toLowerCase().replaceAll("_", " ")}`;
  }
  return base;
}

function formatCpuTitle(status: UnraidStatus): string | undefined {
  const parts: string[] = [];
  if (status.cpuBrand) parts.push(status.cpuBrand);
  if (status.cpuCores && status.cpuThreads) {
    parts.push(`${status.cpuCores}c/${status.cpuThreads}t`);
  } else if (status.cpuCores) {
    parts.push(`${status.cpuCores} cores`);
  }
  return parts.length > 0 ? parts.join(" · ") : undefined;
}
