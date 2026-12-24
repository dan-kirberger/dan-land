import { ServiceLink } from "@/components/ServiceLink";
import { serviceWebLinks } from "@/lib/config/services";
import { getT3CodeStatus } from "@/lib/integrations/t3code/client";
import type { T3CodeAccessMode } from "@/lib/integrations/t3code/types";
import { Card, CardMessage } from "./Card";

const ACCESS_MODE: Record<T3CodeAccessMode, { dot: string; text: string }> = {
  remote: {
    dot: "bg-emerald-400",
    text: "Online · remote browser access ready",
  },
  local: {
    dot: "bg-amber-400",
    text: "Online · local-only (enable Sharing & access for remote)",
  },
  unknown: {
    dot: "bg-emerald-400",
    text: "Server online",
  },
};

export async function T3CodeCard() {
  const result = await getT3CodeStatus();
  if (result.status === "disabled") return null;

  const links = serviceWebLinks("t3code");

  if (result.status === "unreachable") {
    return (
      <Card title="T3 Code" links={links}>
        <CardMessage>{result.error}</CardMessage>
      </Card>
    );
  }

  const mode = ACCESS_MODE[result.data.accessMode];
  return (
    <Card title="T3 Code">
      <ServiceLink
        links={links}
        className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950/40 px-4 py-3 transition-colors hover:border-zinc-700 hover:bg-zinc-800/50"
      >
        <span>
          <span className="block font-medium text-zinc-100">Open T3 Code</span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${mode.dot}`}
            />
            {mode.text}
          </span>
        </span>
        <span aria-hidden className="text-zinc-500">
          ↗
        </span>
      </ServiceLink>
    </Card>
  );
}
