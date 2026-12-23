// Pure parsing and formatting helpers for Unraid GraphQL responses.
// Kept free of server-only imports so unit tests can exercise them directly.

import type {
  NumericScalar,
  UnraidArrayHealth,
  UnraidDiskSummary,
  UnraidGpuSummary,
  UnraidOverviewResponse,
  UnraidParityCheck,
  UnraidRawDisk,
  UnraidStatus,
  UnraidTemperatureResponse,
  UnraidTemperatureSensor,
} from "./types.ts";

const KB = 1024;

export function toNumber(value: NumericScalar): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function clampPercent(value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function toCelsius(value: number, unit?: string | null): number {
  switch (unit?.toUpperCase()) {
    case "FAHRENHEIT":
      return (value - 32) * (5 / 9);
    case "KELVIN":
      return value - 273.15;
    case "RANKINE":
      return (value - 491.67) * (5 / 9);
    default:
      return value;
  }
}

function sensorTemps(
  sensors: readonly UnraidTemperatureSensor[],
  types: readonly string[],
): number[] {
  const wanted = new Set(types);
  const values: number[] = [];
  for (const s of sensors) {
    if (!s.type || !wanted.has(s.type.toUpperCase())) continue;
    const raw = s.current?.value;
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const celsius = toCelsius(raw, s.current?.unit);
    if (celsius > -20 && celsius < 150) {
      values.push(Math.round(celsius));
    }
  }
  return values;
}

function isPresentDisk(disk: UnraidRawDisk): boolean {
  if (disk.status === "DISK_NP") return false;
  return Boolean(disk.name?.trim() || disk.status);
}

function isHealthyDiskStatus(status: string): boolean {
  return status === "DISK_OK" || status === "DISK_NEW" || status === "";
}

function parseDisk(
  disk: UnraidRawDisk,
  role: UnraidDiskSummary["role"],
  index: number,
): UnraidDiskSummary {
  const status = disk.status?.trim() ?? "";
  const errors = Math.max(0, Math.trunc(toNumber(disk.numErrors) ?? 0));
  const fsTotalKb = toNumber(disk.fsSize);
  const fsUsedKb = toNumber(disk.fsUsed);
  const fsFreeKb = toNumber(disk.fsFree);

  const totalBytes =
    fsTotalKb !== undefined && fsTotalKb > 0 ? fsTotalKb * KB : undefined;
  const usedBytes =
    fsUsedKb !== undefined && fsUsedKb >= 0
      ? fsUsedKb * KB
      : totalBytes !== undefined && fsFreeKb !== undefined && fsFreeKb >= 0
        ? Math.max(0, totalBytes - fsFreeKb * KB)
        : undefined;
  const usedPercent =
    totalBytes && usedBytes !== undefined
      ? clampPercent((usedBytes / totalBytes) * 100)
      : undefined;

  const tempRaw = disk.temp;
  const tempC =
    typeof tempRaw === "number" &&
    Number.isFinite(tempRaw) &&
    tempRaw > 0 &&
    tempRaw < 150
      ? Math.round(tempRaw)
      : undefined;

  return {
    name: disk.name?.trim() || `${role}${index + 1}`,
    role,
    status,
    healthy: isHealthyDiskStatus(status) && errors === 0,
    spinning: typeof disk.isSpinning === "boolean" ? disk.isSpinning : undefined,
    tempC,
    usedBytes,
    totalBytes,
    usedPercent,
    errors,
  };
}

function cleanGpuName(vendor?: string | null, type?: string | null): string {
  const v = vendor?.trim() ?? "";
  const t = type?.trim() ?? "";
  let combined = t || v;
  if (v && t && !t.toLowerCase().includes(v.toLowerCase())) {
    combined = `${v} ${t}`;
  }
  return combined
    .replace(/\s*\(rev [^)]+\)\s*/gi, " ")
    .replace(/\bCorporation\b/gi, "")
    .replace(/\bNVIDIA GeForce\b/gi, "GeForce")
    .replace(/\bAdvanced Micro Devices, Inc\.\s*\[AMD\/ATI\]/gi, "AMD")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseUnraidStatus(
  overview: UnraidOverviewResponse,
  temps?: UnraidTemperatureResponse | null,
): UnraidStatus {
  const hostname = overview.info?.os?.hostname?.trim() || "Unraid";
  const version = overview.info?.versions?.core?.unraid?.trim() || undefined;
  const cpuBrand = overview.info?.cpu?.brand?.trim() || undefined;
  const cpuCores =
    typeof overview.info?.cpu?.cores === "number" &&
    overview.info.cpu.cores > 0
      ? overview.info.cpu.cores
      : undefined;
  const cpuThreads =
    typeof overview.info?.cpu?.threads === "number" &&
    overview.info.cpu.threads > 0
      ? overview.info.cpu.threads
      : undefined;

  const cpuPercent = clampPercent(
    toNumber(overview.metrics?.cpu?.percentTotal),
  );

  const mem = overview.metrics?.memory;
  const ramTotalBytes = toNumber(mem?.total);
  const memActive = toNumber(mem?.active);
  const memUsed = toNumber(mem?.used);
  const memAvailable = toNumber(mem?.available);
  const ramUsedBytes =
    memActive !== undefined && memActive > 0
      ? memActive
      : ramTotalBytes !== undefined && memAvailable !== undefined
        ? Math.max(0, ramTotalBytes - memAvailable)
        : memUsed;
  const ramPercent =
    ramTotalBytes && ramTotalBytes > 0 && ramUsedBytes !== undefined
      ? clampPercent((ramUsedBytes / ramTotalBytes) * 100)
      : clampPercent(toNumber(mem?.percentTotal));

  const array = overview.array;
  const arrayState = array?.state?.trim() || "UNKNOWN";
  const capKb = array?.capacity?.kilobytes;
  const capTotalKb = toNumber(capKb?.total);
  const capUsedKb = toNumber(capKb?.used);
  const capFreeKb = toNumber(capKb?.free);
  const arrayTotalBytes =
    capTotalKb !== undefined && capTotalKb > 0 ? capTotalKb * KB : undefined;
  const arrayUsedBytes =
    capUsedKb !== undefined && capUsedKb >= 0
      ? capUsedKb * KB
      : arrayTotalBytes !== undefined &&
          capFreeKb !== undefined &&
          capFreeKb >= 0
        ? Math.max(0, arrayTotalBytes - capFreeKb * KB)
        : undefined;
  const arrayPercent =
    arrayTotalBytes && arrayUsedBytes !== undefined
      ? clampPercent((arrayUsedBytes / arrayTotalBytes) * 100)
      : undefined;

  const parityDisks = (array?.parities ?? [])
    .filter(isPresentDisk)
    .map((d, i) => parseDisk(d, "parity", i));
  const dataDisks = (array?.disks ?? [])
    .filter(isPresentDisk)
    .map((d, i) => parseDisk(d, "data", i));
  const cacheDisks = (array?.caches ?? [])
    .filter(isPresentDisk)
    .map((d, i) => parseDisk(d, "cache", i));
  const disks = [...parityDisks, ...dataDisks, ...cacheDisks];

  let cacheTotalBytes = 0;
  let cacheUsedBytes = 0;
  for (const d of cacheDisks) {
    if (d.totalBytes && d.usedBytes !== undefined) {
      cacheTotalBytes += d.totalBytes;
      cacheUsedBytes += d.usedBytes;
    }
  }
  const cachePercent =
    cacheTotalBytes > 0
      ? clampPercent((cacheUsedBytes / cacheTotalBytes) * 100)
      : undefined;

  const rawParity = array?.parityCheckStatus;
  const parityRunning =
    Boolean(rawParity?.running) || rawParity?.status === "RUNNING";
  const parityPaused =
    Boolean(rawParity?.paused) || rawParity?.status === "PAUSED";
  const parityCheck: UnraidParityCheck | undefined =
    rawParity && (parityRunning || parityPaused)
      ? {
          status: rawParity.status?.trim() || (parityPaused ? "PAUSED" : "RUNNING"),
          running: parityRunning,
          paused: parityPaused,
          progress: clampPercent(toNumber(rawParity.progress)),
          speed: rawParity.speed?.trim() || undefined,
          errors:
            typeof rawParity.errors === "number" &&
            Number.isFinite(rawParity.errors)
              ? rawParity.errors
              : undefined,
        }
      : undefined;

  const diskAlerts = disks.filter((d) => !d.healthy).length;
  const diskTemps = disks
    .map((d) => d.tempC)
    .filter((t): t is number => t !== undefined);
  const hottestDiskC =
    diskTemps.length > 0 ? Math.max(...diskTemps) : undefined;
  const spinningDisks = disks.filter((d) => d.spinning === true).length;

  const sensors = temps?.metrics?.temperature?.sensors ?? [];
  const cpuTemps = sensorTemps(sensors, ["CPU_PACKAGE", "CPU_CORE"]);
  const cpuTempC = cpuTemps.length > 0 ? Math.max(...cpuTemps) : undefined;
  const gpuTemps = sensorTemps(sensors, ["GPU"]);

  const rawGpus = overview.info?.devices?.gpu ?? [];
  const gpus: UnraidGpuSummary[] = rawGpus
    .map((g, i): UnraidGpuSummary | null => {
      const name = cleanGpuName(g.vendorname, g.type);
      if (!name) return null;
      return {
        name,
        blacklisted: Boolean(g.blacklisted),
        tempC: gpuTemps[i],
      };
    })
    .filter((g): g is UnraidGpuSummary => g !== null);

  // If no GPU device metadata came back but a GPU temperature sensor exists, still show it.
  if (gpus.length === 0 && gpuTemps.length > 0) {
    gpus.push({ name: "GPU", blacklisted: false, tempC: gpuTemps[0] });
  }

  let arrayHealth: UnraidArrayHealth;
  if (arrayState === "STOPPED") {
    arrayHealth = "stopped";
  } else if (arrayState !== "STARTED" || diskAlerts > 0) {
    arrayHealth = "degraded";
  } else if (parityCheck) {
    arrayHealth = "parity";
  } else {
    arrayHealth = "started";
  }

  return {
    hostname,
    version,
    cpuBrand,
    cpuCores,
    cpuThreads,
    cpuPercent,
    cpuTempC,
    ramUsedBytes,
    ramTotalBytes,
    ramPercent,
    arrayState,
    arrayHealth,
    arrayUsedBytes,
    arrayTotalBytes,
    arrayPercent,
    cacheUsedBytes: cacheTotalBytes > 0 ? cacheUsedBytes : undefined,
    cacheTotalBytes: cacheTotalBytes > 0 ? cacheTotalBytes : undefined,
    cachePercent,
    parityCheck,
    gpus,
    disks,
    diskAlerts,
    hottestDiskC,
    spinningDisks,
  };
}

/** Human-friendly binary storage size (MB / GB / TB). */
export function formatBytes(bytes: number): string {
  const TB = 1024 ** 4;
  const GB = 1024 ** 3;
  const MB = 1024 ** 2;
  if (bytes >= TB) {
    const val = bytes / TB;
    return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))} TB`;
  }
  if (bytes >= GB) {
    const val = bytes / GB;
    return `${val >= 100 ? Math.round(val) : Number(val.toFixed(1))} GB`;
  }
  return `${Math.max(0, Math.round(bytes / MB))} MB`;
}

/** Compact used/total pair sharing a unit when both are in TB or GB. */
export function formatBytesPair(used: number, total: number): string {
  const TB = 1024 ** 4;
  const GB = 1024 ** 3;
  if (total >= TB && used >= TB * 0.1) {
    const u = used / TB;
    const t = total / TB;
    return `${u >= 100 ? Math.round(u) : Number(u.toFixed(1))} / ${t >= 100 ? Math.round(t) : Number(t.toFixed(1))} TB`;
  }
  if (total >= GB && total < TB) {
    const u = used / GB;
    const t = total / GB;
    return `${u >= 100 ? Math.round(u) : Number(u.toFixed(1))} / ${t >= 100 ? Math.round(t) : Number(t.toFixed(1))} GB`;
  }
  return `${formatBytes(used)} / ${formatBytes(total)}`;
}
