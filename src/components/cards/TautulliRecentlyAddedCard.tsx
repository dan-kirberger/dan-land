/* eslint-disable @next/next/no-img-element -- artwork comes through our own
   proxy route; next/image optimization would just re-proxy it */
import { getRecentlyAdded } from "@/lib/integrations/tautulli/client";
import { tautulliImageUrl } from "@/lib/integrations/tautulli/image";
import { serviceWebLinks } from "@/lib/config/services";
import { Card, CardMessage } from "./Card";

export async function TautulliRecentlyAddedCard() {
  const result = await getRecentlyAdded();
  if (result.status === "disabled") return null;

  return (
    <Card title="Plex — Recently Added" links={serviceWebLinks("tautulli")}>
      {result.status === "unreachable" ? (
        <CardMessage>{result.error}</CardMessage>
      ) : result.data.length === 0 ? (
        <CardMessage>Nothing recently added</CardMessage>
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 group-data-[size=large]/tile:grid-cols-3 sm:group-data-[size=large]/tile:grid-cols-4 md:group-data-[size=large]/tile:grid-cols-6">
            {result.data.map((m, i) => (
              <li
                key={m.id}
                className={
                  i >= 4
                    ? "min-w-0 group-data-[size=small]/tile:hidden"
                    : "min-w-0"
                }
              >
                {m.thumb && (
                  <img
                    src={tautulliImageUrl(m.thumb, 240)}
                    alt=""
                    className="aspect-[2/3] w-full rounded object-cover"
                  />
                )}
                <p className="mt-1 truncate text-xs text-zinc-300">
                  {m.title}
                </p>
                {m.year && (
                  <p className="truncate text-xs text-zinc-500">{m.year}</p>
                )}
              </li>
            ))}
          </ul>
          {result.data.length > 4 && (
            <p className="mt-2.5 hidden text-xs text-zinc-500 group-data-[size=small]/tile:block">
              +{result.data.length - 4} more recently added
            </p>
          )}
        </>
      )}
    </Card>
  );
}
