"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useLiveStatus } from "./useLiveStatus";

interface StatusStripProps {
  /** Configured services, shown as "checking" until the first reply */
  services: { id: string; name: string }[];
  /** Optional right-aligned action (e.g. Edit layout button) */
  trailing?: ReactNode;
}

export function StatusStrip({
  services: configured,
  trailing,
}: StatusStripProps) {
  const router = useRouter();
  const { services, checkedAt, lost } = useLiveStatus();

  // Cards are rendered on the server. When something goes down or comes back,
  // re-render them so they don't disagree with the strip.
  const summary = services?.map((s) => `${s.id}:${s.check.ok}`).join();
  const previous = useRef<string>(undefined);
  useEffect(() => {
    if (summary === undefined) return;
    if (previous.current !== undefined && previous.current !== summary) {
      router.refresh();
    }
    previous.current = summary;
  }, [summary, router]);

  return (
    <section
      aria-label="Service status"
      className="flex flex-wrap items-center gap-2 text-xs"
    >
      {lost ? (
        <span
          role="alert"
          className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-red-300"
        >
          Lost contact with dan-land. Retrying…
        </span>
      ) : (
        (services ?? configured.map((s) => ({ ...s, check: null }))).map(
          ({ id, name, check }) => (
            <span
              key={id}
              title={check && !check.ok ? check.message : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${
                check === null
                  ? "border-zinc-800 bg-zinc-900/60 text-zinc-500"
                  : check.ok
                    ? "border-zinc-800 bg-zinc-900/60 text-zinc-300"
                    : "border-red-500/30 bg-red-500/10 text-red-300"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  check === null
                    ? "animate-pulse bg-zinc-600"
                    : check.ok
                      ? "bg-emerald-400"
                      : "bg-red-400"
                }`}
              />
              {name}
              <span className={check?.ok === false ? "" : "text-zinc-500"}>
                {check === null
                  ? "checking…"
                  : check.ok
                    ? `${check.latencyMs} ms`
                    : check.label}
              </span>
            </span>
          ),
        )
      )}
      {(checkedAt || trailing) && (
        <div className="ml-auto flex items-center gap-3">
          {checkedAt && (
            <span className="text-zinc-600">
              Checked {checkedAt.toLocaleTimeString()}
            </span>
          )}
          {trailing}
        </div>
      )}
    </section>
  );
}
