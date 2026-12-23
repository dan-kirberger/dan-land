import {
  getRadarrQueue,
  getUpcomingMovies,
} from "@/lib/integrations/radarr/client";
import { serviceWebLinks } from "@/lib/config/services";
import { Card, CardMessage } from "./Card";

export async function RadarrCard() {
  const [queue, upcoming] = await Promise.all([
    getRadarrQueue(),
    getUpcomingMovies(),
  ]);
  if (queue.status === "disabled") return null;

  return (
    <Card title="Radarr" links={serviceWebLinks("radarr")}>
      {queue.status === "unreachable" ? (
        <CardMessage>{queue.error}</CardMessage>
      ) : (
        <div className="space-y-4 group-data-[size=large]/tile:grid group-data-[size=large]/tile:grid-cols-1 group-data-[size=large]/tile:gap-6 group-data-[size=large]/tile:space-y-0 md:group-data-[size=large]/tile:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-medium text-zinc-500">
              Downloading
            </h3>
            {queue.data.items.length === 0 ? (
              <p className="text-sm text-zinc-500">Queue is empty</p>
            ) : (
              <ul className="space-y-3">
                {queue.data.items.map((item) => (
                  <li key={item.id}>
                    <p className="truncate text-sm font-medium text-zinc-100">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {item.status}
                      {item.timeleft && ` · ${item.timeleft} left`}
                    </p>
                    <div className="mt-2 h-1 overflow-hidden rounded bg-zinc-800">
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="mb-2 text-xs font-medium text-zinc-500">
              Upcoming
            </h3>
            {upcoming.status !== "ok" || upcoming.data.length === 0 ? (
              <p className="text-sm text-zinc-500">Nothing upcoming</p>
            ) : (
              <>
                <ul className="space-y-1">
                  {upcoming.data.map((m, i) => (
                    <li
                      key={m.id}
                      className={`flex justify-between gap-2 text-sm ${
                        i >= 5 ? "group-data-[size=small]/tile:hidden" : ""
                      }`}
                    >
                      <span className="truncate text-zinc-300">{m.title}</span>
                      {m.releaseDate && (
                        <span className="shrink-0 text-xs text-zinc-500">
                          {new Date(m.releaseDate).toLocaleDateString()}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                {upcoming.data.length > 5 && (
                  <p className="mt-2 hidden text-xs text-zinc-500 group-data-[size=small]/tile:block">
                    +{upcoming.data.length - 5} more upcoming
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
