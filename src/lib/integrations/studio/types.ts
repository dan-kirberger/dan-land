// The slice of Studio's GET /api/printer that the card uses. Studio
// (3d-printing repo) turns the printer's raw MQTT reports into this shape.

export interface PrinterSnapshot {
  /** Studio has printer credentials */
  configured: boolean;
  name: string;
  /** Studio's connection to the printer is up right now */
  connected: boolean;
  /** Null until the first report. Goes stale while disconnected. */
  telemetry: {
    job: {
      /** Bambu's gcode_state: RUNNING, PREPARE, PAUSE, FINISH, FAILED, IDLE… */
      state: string;
      /** Current step in words, e.g. "Heating hotend" */
      stage: string;
      name: string;
      progress_pct: number | null;
      remaining_min: number | null;
      layer: number | null;
      total_layers: number | null;
    };
    temperatures: {
      extruders: {
        label: string;
        temp_c: number | null;
        target_c: number | null;
      }[];
      bed_c: number | null;
      bed_target_c: number | null;
      chamber_c: number | null;
      chamber_target_c: number | null;
    };
    alerts: unknown[];
  } | null;
}

export type PrinterState =
  | "printing"
  | "paused"
  | "finished"
  | "failed"
  | "idle";

export interface PrinterTemp {
  label: string;
  actual: number;
  /** Set while heating or holding a temperature */
  target?: number;
}

export type PrinterStatus =
  /** Nothing current to show, and why */
  | { online: false; name: string; reason: string }
  | {
      online: true;
      name: string;
      state: PrinterState;
      stage: string;
      jobName: string;
      /** 0–100 */
      percentage: number;
      remainingMin?: number;
      layer?: string;
      temps: PrinterTemp[];
      alertCount: number;
    };
