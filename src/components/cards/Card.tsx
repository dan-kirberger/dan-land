import type { ReactNode } from "react";
import { ServiceLink } from "@/components/ServiceLink";
import type { ServiceWebLinks } from "@/lib/dashboard/links";

interface CardProps {
  title: string;
  /** Optional short metadata next to the title (e.g. GPU model) */
  meta?: string;
  metaTitle?: string;
  /** Link to the "real" tool this card summarizes (static fallback) */
  href?: string;
  /** Internal (LAN) and external (Tailscale) browser links */
  links?: ServiceWebLinks;
  /** Optional custom header action (e.g. an in-app Next.js Link) */
  action?: ReactNode;
  /** Tighter spacing for compact status panels */
  compact?: boolean;
  children: ReactNode;
}

export function Card({
  title,
  meta,
  metaTitle,
  href,
  links,
  action,
  compact = false,
  children,
}: CardProps) {
  return (
    <section
      className={`h-full rounded-xl border border-zinc-800 bg-zinc-900/60 ${
        compact ? "px-3.5 py-2.5" : "p-4"
      }`}
    >
      <header
        className={`flex items-baseline justify-between gap-2 ${
          compact ? "mb-2" : "mb-3"
        }`}
      >
        <div className="flex min-w-0 items-baseline gap-2">
          <h2
            className={`shrink-0 font-semibold uppercase tracking-wider text-zinc-400 ${
              compact ? "text-xs" : "text-sm"
            }`}
          >
            {title}
          </h2>
          {meta && (
            <span
              title={metaTitle}
              className="truncate text-xs text-zinc-500"
            >
              {meta}
            </span>
          )}
        </div>
        {action ??
          ((links || href) && (
            <ServiceLink
              links={links}
              href={href}
              className="shrink-0 text-xs text-zinc-500 transition-colors hover:text-zinc-300"
            >
              open ↗
            </ServiceLink>
          ))}
      </header>
      {children}
    </section>
  );
}

export function CardMessage({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <p
      className={
        compact
          ? "py-1 text-xs text-zinc-500"
          : "py-6 text-center text-sm text-zinc-500"
      }
    >
      {children}
    </p>
  );
}

export function CardSkeleton({
  title,
  compact = false,
}: {
  title: string;
  compact?: boolean;
}) {
  return (
    <Card title={title} compact={compact}>
      <div
        className={`animate-pulse ${compact ? "space-y-1.5 py-0.5" : "space-y-2 py-2"}`}
      >
        <div
          className={`w-3/4 rounded bg-zinc-800 ${compact ? "h-3" : "h-4"}`}
        />
        <div
          className={`w-1/2 rounded bg-zinc-800 ${compact ? "h-2.5" : "h-4"}`}
        />
      </div>
    </Card>
  );
}
