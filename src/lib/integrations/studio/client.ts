// Server-only fetchers for Studio, the 3d-printing web app. Studio holds the
// one connection to the 3D printer, so dan-land needs no printer credentials.

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import { asUnreachable, fetchJson, wrongApp } from "../http";
import type {
  PrinterSnapshot,
  PrinterState,
  PrinterStatus,
  PrinterTemp,
} from "./types";

export async function probeStudio(
  c: ServiceConfig,
): Promise<string | undefined> {
  const info = await fetchJson<{
    version?: string;
    printer?: object;
    printers?: unknown[];
  }>(`${c.baseUrl}/api/info`);
  if (!info.printer && !Array.isArray(info.printers)) throw wrongApp();
  return info.version;
}

const STATES: Record<string, PrinterState> = {
  PREPARE: "printing",
  SLICING: "printing",
  RUNNING: "printing",
  PAUSE: "paused",
  FINISH: "finished",
  FAILED: "failed",
};

function toTemp(
  label: string,
  actual: number | null,
  target: number | null,
): PrinterTemp[] {
  if (actual === null) return [];
  return [
    {
      label,
      actual: Math.round(actual),
      target: target ? Math.round(target) : undefined,
    },
  ];
}

function toStatus(snapshot: PrinterSnapshot): PrinterStatus {
  const { name, configured, connected, telemetry } = snapshot;
  const offline = (reason: string) => ({ online: false as const, name, reason });

  if (!configured) return offline("Studio isn't set up with a printer yet.");
  // Studio keeps the last report, which would look like a print still running
  if (!connected) {
    return offline("Studio can't reach the printer. It may be turned off.");
  }
  if (!telemetry) return offline("Waiting for the printer's first report.");

  const { job, temperatures: t, alerts } = telemetry;
  const state = STATES[job.state] ?? "idle";
  return {
    online: true,
    name,
    state,
    // The printer can report no current step ("Idle") in the middle of a job
    stage:
      state === "printing" && (!job.stage || job.stage === "Idle")
        ? "Printing"
        : job.stage || "Idle",
    jobName: job.name,
    percentage: job.progress_pct ?? 0,
    remainingMin: job.remaining_min ?? undefined,
    layer:
      job.layer !== null && job.total_layers
        ? `${job.layer}/${job.total_layers}`
        : undefined,
    temps: [
      ...t.extruders.flatMap((e) => toTemp(e.label, e.temp_c, e.target_c)),
      ...toTemp("Bed", t.bed_c, t.bed_target_c),
      ...toTemp("Chamber", t.chamber_c, t.chamber_target_c),
    ],
    alertCount: alerts.length,
  };
}

function isSnapshot(value: unknown): value is PrinterSnapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as PrinterSnapshot).connected === "boolean"
  );
}

export async function getPrinterStatuses(): Promise<
  IntegrationResult<PrinterStatus[]>
> {
  const c = serviceConfig("studio");
  if (!c) return { status: "disabled" };
  try {
    const raw = await fetchJson<
      PrinterSnapshot | { printers?: unknown[] }
    >(`${c.baseUrl}/api/printer`);
    if (
      typeof raw === "object" &&
      raw !== null &&
      "printers" in raw &&
      Array.isArray(raw.printers)
    ) {
      if (!raw.printers.every(isSnapshot)) throw wrongApp();
      return { status: "ok", data: raw.printers.map(toStatus) };
    }
    if (!isSnapshot(raw)) throw wrongApp();
    return { status: "ok", data: [toStatus(raw)] };
  } catch (err) {
    return asUnreachable(err);
  }
}
