import { allStatuses } from "@/lib/integrations/status";
import type { StatusResponse } from "@/lib/integrations/types";

export const dynamic = "force-dynamic";

/** Live reachability of each configured service. No URLs or keys. */
export async function GET() {
  const body: StatusResponse = { services: await allStatuses() };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
