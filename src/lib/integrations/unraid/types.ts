// Types for Unraid's native GraphQL API (/graphql) and normalized card data.

export type NumericScalar = number | string | null | undefined;

export interface UnraidRawDisk {
  name?: string | null;
  status?: string | null;
  temp?: number | null;
  fsSize?: NumericScalar;
  fsUsed?: NumericScalar;
  fsFree?: NumericScalar;
  numErrors?: NumericScalar;
  isSpinning?: boolean | null;
}

export interface UnraidRawGpu {
  vendorname?: string | null;
  type?: string | null;
  class?: string | null;
  blacklisted?: boolean | null;
}

export interface UnraidOverviewResponse {
  info?: {
    os?: {
      hostname?: string | null;
    } | null;
    versions?: {
      core?: {
        unraid?: string | null;
      } | null;
    } | null;
    cpu?: {
      brand?: string | null;
      cores?: number | null;
      threads?: number | null;
    } | null;
    devices?: {
      gpu?: UnraidRawGpu[] | null;
    } | null;
  } | null;
  metrics?: {
    cpu?: {
      percentTotal?: number | null;
    } | null;
    memory?: {
      total?: NumericScalar;
      used?: NumericScalar;
      active?: NumericScalar;
      available?: NumericScalar;
      percentTotal?: number | null;
    } | null;
  } | null;
  array?: {
    state?: string | null;
    capacity?: {
      kilobytes?: {
        free?: NumericScalar;
        used?: NumericScalar;
        total?: NumericScalar;
      } | null;
    } | null;
    parities?: UnraidRawDisk[] | null;
    disks?: UnraidRawDisk[] | null;
    caches?: UnraidRawDisk[] | null;
    parityCheckStatus?: {
      status?: string | null;
      progress?: number | null;
      running?: boolean | null;
      paused?: boolean | null;
      speed?: string | null;
      errors?: number | null;
    } | null;
  } | null;
}

export interface UnraidTemperatureSensor {
  name?: string | null;
  type?: string | null;
  current?: {
    value?: number | null;
    unit?: string | null;
  } | null;
}

export interface UnraidTemperatureResponse {
  metrics?: {
    temperature?: {
      sensors?: UnraidTemperatureSensor[] | null;
    } | null;
  } | null;
}

export type UnraidArrayHealth = "started" | "parity" | "degraded" | "stopped";

export interface UnraidDiskSummary {
  name: string;
  role: "parity" | "data" | "cache";
  status: string;
  healthy: boolean;
  spinning?: boolean;
  tempC?: number;
  usedBytes?: number;
  totalBytes?: number;
  usedPercent?: number;
  errors: number;
}

export interface UnraidGpuSummary {
  name: string;
  blacklisted: boolean;
  tempC?: number;
}

export interface UnraidParityCheck {
  status: string;
  running: boolean;
  paused: boolean;
  progress?: number;
  speed?: string;
  errors?: number;
}

export interface UnraidStatus {
  hostname: string;
  version?: string;
  cpuBrand?: string;
  cpuCores?: number;
  cpuThreads?: number;
  cpuPercent?: number;
  cpuTempC?: number;
  ramUsedBytes?: number;
  ramTotalBytes?: number;
  ramPercent?: number;
  arrayState: string;
  arrayHealth: UnraidArrayHealth;
  arrayUsedBytes?: number;
  arrayTotalBytes?: number;
  arrayPercent?: number;
  cacheUsedBytes?: number;
  cacheTotalBytes?: number;
  cachePercent?: number;
  parityCheck?: UnraidParityCheck;
  gpus: UnraidGpuSummary[];
  disks: UnraidDiskSummary[];
  diskAlerts: number;
  hottestDiskC?: number;
  spinningDisks: number;
}
