"use client";

import type { ReactNode } from "react";
import {
  resolveServiceLink,
  type ServiceWebLinks,
} from "@/lib/dashboard/links";
import { useLinkMode } from "./useLinkMode";

interface ServiceLinkProps {
  links?: ServiceWebLinks;
  /** Static fallback when a card doesn't pass internal/external links */
  href?: string;
  className?: string;
  children: ReactNode;
}

/** External anchor that follows the page's LAN / Tailscale link mode toggle. */
export function ServiceLink({
  links,
  href,
  className,
  children,
}: ServiceLinkProps) {
  const { mode } = useLinkMode();
  const resolved = resolveServiceLink(links, mode) ?? href;
  if (!resolved) return null;

  return (
    <a
      href={resolved}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}
