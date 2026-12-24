// Server-only T3 Code fetchers.

import "server-only";
import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import { asUnreachable, fetchJson, wrongApp } from "../http";
import type { IntegrationResult } from "../types";
import { parseT3CodeSession } from "./parse";
import type { T3CodeStatus } from "./types";

async function fetchT3CodeSession(c: ServiceConfig): Promise<T3CodeStatus> {
  const raw = await fetchJson<unknown>(`${c.baseUrl}/api/auth/session`);
  const parsed = parseT3CodeSession(raw);
  if (!parsed) throw wrongApp();
  return parsed;
}

export async function probeT3Code(
  c: ServiceConfig,
): Promise<string | undefined> {
  await fetchT3CodeSession(c);
  return undefined;
}

export async function getT3CodeStatus(): Promise<
  IntegrationResult<T3CodeStatus>
> {
  const c = serviceConfig("t3code");
  if (!c) return { status: "disabled" };
  try {
    return { status: "ok", data: await fetchT3CodeSession(c) };
  } catch (err) {
    return asUnreachable(err);
  }
}
