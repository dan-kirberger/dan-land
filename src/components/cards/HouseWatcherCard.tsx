import { ServiceLink } from "@/components/ServiceLink";
import { serviceWebLinks } from "@/lib/config/services";
import {
  getHouseDevices,
  type HouseDevices,
} from "@/lib/integrations/housewatcher/client";
import { Card, CardMessage } from "./Card";

const DEVICES: Record<HouseDevices, { dot: string; text: string }> = {
  demo: {
    dot: "bg-zinc-500",
    text: "Showing demo devices. Home Assistant isn't connected yet.",
  },
  live: { dot: "bg-emerald-400", text: "Live from Home Assistant" },
  offline: {
    dot: "bg-red-400",
    text: "House Watcher can't reach Home Assistant.",
  },
};

export async function HouseWatcherCard() {
  const result = await getHouseDevices();
  if (result.status === "disabled") return null;

  const links = serviceWebLinks("housewatcher");

  if (result.status === "unreachable") {
    return (
      <Card title="House Watcher" links={links}>
        <CardMessage>{result.error}</CardMessage>
      </Card>
    );
  }

  const devices = DEVICES[result.data];
  return (
    <Card title="House Watcher">
      <ServiceLink
        links={links}
        className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-950/40 px-4 py-3 transition-colors hover:border-zinc-700 hover:bg-zinc-800/50"
      >
        <span>
          <span className="block font-medium text-zinc-100">
            Open the 3D house
          </span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${devices.dot}`}
            />
            {devices.text}
          </span>
        </span>
        <span aria-hidden className="text-zinc-500">
          ↗
        </span>
      </ServiceLink>
    </Card>
  );
}
