import type { ServiceId } from "./services";

/**
 * Every integration fetcher returns one of these instead of throwing:
 * - disabled: not configured — the card should render nothing
 * - unreachable: service didn't respond / errored — card shows a soft failure.
 *   `error` is a plain sentence that is safe to display (no URLs or keys).
 * - ok: data ready
 */
export type IntegrationResult<T> =
  | { status: "disabled" }
  | { status: "unreachable"; error: string }
  | { status: "ok"; data: T };

/** Outcome of a connection check. Safe to send to the browser. */
export type CheckResult =
  | { ok: true; version?: string; latencyMs: number }
  | {
      ok: false;
      /** A few words, for the status strip */
      label: string;
      /** A full sentence, with what to try */
      message: string;
    };

export type StatusId = ServiceId | "weather";

export interface ServiceStatus {
  id: StatusId;
  name: string;
  check: CheckResult;
}

export interface StatusResponse {
  services: ServiceStatus[];
}
