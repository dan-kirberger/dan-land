// The slice of Workhorse's GET /health that the dashboard uses.
// Workhorse (dan-kirberger/workhorse) exposes /health without a token.

export type WorkhorseState =
  | "idle"
  | "working"
  | "paused"
  | "gaming"
  | "sharing";

export interface WorkhorseHealth {
  ok: boolean;
  version?: string;
  capabilities: string[];
  state: string;
  paused?: { reason?: string; since?: number } | null;
  mode?: string;
  game?: string | null;
  gpu?: string | null;
  loaded?: string[];
  agent?: { fresh?: boolean } | null;
  load: {
    level?: string;
    gpu_util?: number | null;
    vram_free_gb?: number | null;
    vram_used_gb?: number | null;
    vram_total_gb?: number | null;
    vram_ours_gb?: number | null;
    running?: string | null;
    running_s?: number | null;
    queued?: number;
    done?: number;
  };
}

export interface WorkhorseStatus {
  ok: boolean;
  state: WorkhorseState;
  gpuName?: string;
  gpuUtil?: number;
  vramUsedGb?: number;
  vramTotalGb?: number;
  vramOursGb?: number;
  game?: string;
  pausedReason?: string;
  runningTask?: string;
  runningSeconds?: number;
  queued: number;
  done: number;
  loadedModels: string[];
  agentOffline: boolean;
}
