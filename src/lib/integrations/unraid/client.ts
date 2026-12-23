// Server-only fetchers for Unraid's built-in GraphQL API (/graphql).
// Uses an API key (Viewer role) sent in the x-api-key header.

import { serviceConfig, type ServiceConfig } from "@/lib/config/services";
import type { IntegrationResult } from "../types";
import {
  asUnreachable,
  badKey,
  IntegrationError,
  postJson,
  wrongApp,
} from "../http";
import { parseUnraidStatus } from "./parse";
import type {
  UnraidOverviewResponse,
  UnraidStatus,
  UnraidTemperatureResponse,
} from "./types";

interface GraphqlError {
  message?: string;
  extensions?: {
    code?: string;
  };
}

interface GraphqlResponse<T> {
  data?: T | null;
  errors?: GraphqlError[];
}

const PROBE_QUERY = `
  query ProbeUnraid {
    info {
      os { hostname }
      versions { core { unraid } }
    }
  }
`;

const OVERVIEW_QUERY = `
  query UnraidOverview {
    info {
      os { hostname }
      versions { core { unraid } }
      cpu { brand cores threads }
      devices {
        gpu { vendorname type class blacklisted }
      }
    }
    metrics {
      cpu { percentTotal }
      memory { total used active available percentTotal }
    }
    array {
      state
      capacity {
        kilobytes { free used total }
      }
      parities { name status temp numErrors isSpinning }
      disks { name status temp fsSize fsUsed fsFree numErrors isSpinning }
      caches { name status temp fsSize fsUsed fsFree numErrors isSpinning }
      parityCheckStatus { status progress running paused speed errors }
    }
  }
`;

const TEMPERATURE_QUERY = `
  query UnraidTemperatures {
    metrics {
      temperature {
        sensors {
          name
          type
          current { value unit }
        }
      }
    }
  }
`;

function graphqlEndpoint(baseUrl: string): string {
  return `${baseUrl.replace(/\/graphql$/i, "")}/graphql`;
}

function classifyGraphqlErrors(errors: GraphqlError[]): IntegrationError {
  const codes = errors
    .map((e) => e.extensions?.code?.toUpperCase() ?? "")
    .join(" ");
  const messages = errors.map((e) => e.message ?? "").join(" ");

  if (
    /UNAUTHENTICATED/.test(codes) ||
    /invalid api key|unauthorized|unauthenticated|missing.*api.?key/i.test(
      messages,
    )
  ) {
    return badKey();
  }
  if (/FORBIDDEN/.test(codes) || /forbidden|permission/i.test(messages)) {
    return new IntegrationError(
      "permission denied",
      "Reached Unraid, but this API key doesn't have Viewer read permissions.",
    );
  }
  return wrongApp();
}

async function queryUnraid<T>(c: ServiceConfig, query: string): Promise<T> {
  const res = await postJson<GraphqlResponse<T>>(
    graphqlEndpoint(c.baseUrl),
    { query },
    { "x-api-key": c.apiKey },
  );

  if (!res || typeof res !== "object") throw wrongApp();
  if (res.errors?.length && !res.data) {
    throw classifyGraphqlErrors(res.errors);
  }
  if (!res.data || typeof res.data !== "object") {
    throw wrongApp();
  }
  return res.data;
}

export async function probeUnraid(
  c: ServiceConfig,
): Promise<string | undefined> {
  const data = await queryUnraid<UnraidOverviewResponse>(c, PROBE_QUERY);
  if (!data.info) throw wrongApp();
  return (
    data.info.versions?.core?.unraid?.trim() ||
    data.info.os?.hostname?.trim() ||
    undefined
  );
}

export async function getUnraidStatus(): Promise<
  IntegrationResult<UnraidStatus>
> {
  const c = serviceConfig("unraid");
  if (!c) return { status: "disabled" };

  try {
    const [overview, temps] = await Promise.all([
      queryUnraid<UnraidOverviewResponse>(c, OVERVIEW_QUERY),
      // Temperature metrics were added in newer Unraid API builds; treat as optional.
      queryUnraid<UnraidTemperatureResponse>(c, TEMPERATURE_QUERY).catch(
        () => null,
      ),
    ]);
    if (!overview.info && !overview.metrics && !overview.array) {
      throw wrongApp();
    }
    return { status: "ok", data: parseUnraidStatus(overview, temps) };
  } catch (err) {
    return asUnreachable(err);
  }
}
