import { serviceWebLinks } from "@/lib/config/services";
import { getPendingRequests } from "@/lib/integrations/seerr/client";
import { Card, CardMessage } from "./Card";

export async function SeerrCard() {
  const result = await getPendingRequests();
  if (result.status === "disabled") return null;

  return (
    <Card title="Seerr — Pending Requests" links={serviceWebLinks("seerr")}>
      {result.status === "unreachable" ? (
        <CardMessage>{result.error}</CardMessage>
      ) : result.data.requests.length === 0 ? (
        <CardMessage>No pending requests</CardMessage>
      ) : (
        <>
          <ul className="space-y-2 group-data-[size=large]/tile:grid group-data-[size=large]/tile:grid-cols-1 group-data-[size=large]/tile:gap-x-6 group-data-[size=large]/tile:gap-y-2 group-data-[size=large]/tile:space-y-0 md:group-data-[size=large]/tile:grid-cols-2">
            {result.data.requests.map((r, i) => (
              <li
                key={r.id}
                className={`flex justify-between gap-2 text-sm ${
                  i >= 5 ? "group-data-[size=small]/tile:hidden" : ""
                }`}
              >
                <span className="truncate text-zinc-300">
                  {r.title}{" "}
                  <span className="text-xs text-zinc-500">({r.type})</span>
                </span>
                <span className="shrink-0 text-xs text-zinc-500">
                  {r.requestedBy}
                </span>
              </li>
            ))}
          </ul>
          {result.data.requests.length > 5 && (
            <p className="mt-2 hidden text-xs text-zinc-500 group-data-[size=small]/tile:block">
              +{result.data.requests.length - 5} more pending
            </p>
          )}
        </>
      )}
    </Card>
  );
}
