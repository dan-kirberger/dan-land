import { serviceWebLinks } from "@/lib/config/services";
import { getSabQueue } from "@/lib/integrations/sabnzbd/client";
import { Card, CardMessage } from "./Card";

export async function SabnzbdCard() {
  const result = await getSabQueue();
  if (result.status === "disabled") return null;

  return (
    <Card title="SABnzbd — Queue" links={serviceWebLinks("sabnzbd")}>
      {result.status === "unreachable" ? (
        <CardMessage>{result.error}</CardMessage>
      ) : result.data.slots.length === 0 ? (
        <CardMessage>
          {result.data.paused ? "Queue is paused" : "Queue is empty"}
        </CardMessage>
      ) : (
        <>
          <ul className="space-y-3 group-data-[size=large]/tile:grid group-data-[size=large]/tile:grid-cols-1 group-data-[size=large]/tile:gap-4 group-data-[size=large]/tile:space-y-0 md:group-data-[size=large]/tile:grid-cols-2">
            {result.data.slots.map((s, i) => (
              <li
                key={i}
                className={
                  i >= 4 ? "group-data-[size=small]/tile:hidden" : undefined
                }
              >
                <p className="truncate text-sm font-medium text-zinc-100">
                  {s.filename}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {s.status}
                  {s.timeleft && ` · ${s.timeleft} left`}
                  {` · ${s.sizeLeftMb.toFixed(0)} MB left`}
                </p>
                <div className="mt-2 h-1 overflow-hidden rounded bg-zinc-800">
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${s.percentage}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          {result.data.slots.length > 4 && (
            <p className="mt-2.5 hidden text-xs text-zinc-500 group-data-[size=small]/tile:block">
              +{result.data.slots.length - 4} more in queue
            </p>
          )}
        </>
      )}
    </Card>
  );
}
