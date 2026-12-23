"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { AutoRefresh } from "./AutoRefresh";
import { StatusStrip } from "./StatusStrip";
import { useDashboardLayout } from "./useDashboardLayout";
import { LinkModeProvider, useLinkMode } from "./useLinkMode";
import type { LinkMode } from "@/lib/dashboard/links";
import {
  TILE_META,
  type TileId,
  type TileSize,
} from "@/lib/dashboard/layout";

export interface DashboardTileSlot {
  id: TileId;
  content: ReactNode;
}

interface DashboardBoardProps {
  services: { id: string; name: string }[];
  autoRefresh: boolean;
  defaultLinkMode: LinkMode;
  tiles: DashboardTileSlot[];
}

type DropPosition = "before" | "after";

interface DropTarget {
  id: TileId;
  position: DropPosition;
  axis: "horizontal" | "vertical";
}

export function DashboardBoard({
  services,
  autoRefresh,
  defaultLinkMode,
  tiles: slots,
}: DashboardBoardProps) {
  return (
    <LinkModeProvider defaultMode={defaultLinkMode}>
      <DashboardBoardContent
        services={services}
        autoRefresh={autoRefresh}
        tiles={slots}
      />
    </LinkModeProvider>
  );
}

function DashboardBoardContent({
  services,
  autoRefresh,
  tiles: slots,
}: Omit<DashboardBoardProps, "defaultLinkMode">) {
  const [isEditing, setIsEditing] = useState(false);
  const [draggingId, setDraggingId] = useState<TileId | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
  const suppressDragRef = useRef(false);

  const enabledIds = useMemo(() => slots.map((s) => s.id), [slots]);
  const slotById = useMemo(
    () => new Map(slots.map((s) => [s.id, s.content])),
    [slots],
  );

  const { tiles, customized, moveTile, nudgeTile, setTileSize, resetLayout } =
    useDashboardLayout(enabledIds);

  useEffect(() => {
    if (!isEditing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsEditing(false);
        setDraggingId(null);
        setDropTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEditing]);

  const exitEditMode = useCallback(() => {
    setIsEditing(false);
    setDraggingId(null);
    setDropTarget(null);
  }, []);

  const handleDragStart = useCallback(
    (e: DragEvent<HTMLDivElement>, id: TileId) => {
      if (suppressDragRef.current) {
        e.preventDefault();
        return;
      }
      setDraggingId(id);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
    },
    [],
  );

  const handleDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>, id: TileId, size: TileSize) => {
      if (!draggingId || draggingId === id) {
        if (dropTarget?.id === id) setDropTarget(null);
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";

      const rect = e.currentTarget.getBoundingClientRect();
      const isTwoCol =
        typeof window !== "undefined" && window.innerWidth >= 768;
      const axis: "horizontal" | "vertical" =
        isTwoCol && size === "small" ? "horizontal" : "vertical";
      const position: DropPosition =
        axis === "horizontal"
          ? e.clientX < rect.left + rect.width / 2
            ? "before"
            : "after"
          : e.clientY < rect.top + rect.height / 2
            ? "before"
            : "after";

      setDropTarget((prev) =>
        prev &&
        prev.id === id &&
        prev.position === position &&
        prev.axis === axis
          ? prev
          : { id, position, axis },
      );
    },
    [draggingId, dropTarget],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>, targetId: TileId) => {
      e.preventDefault();
      const sourceId = draggingId;
      const position =
        dropTarget?.id === targetId ? dropTarget.position : "before";
      setDraggingId(null);
      setDropTarget(null);
      if (sourceId && sourceId !== targetId) {
        moveTile(sourceId, targetId, position);
      }
    },
    [draggingId, dropTarget, moveTile],
  );

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setDropTarget(null);
  }, []);

  const { mode: linkMode, setMode: setLinkMode } = useLinkMode();

  const trailingControls =
    tiles.length > 0 ? (
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Open links via"
          title="Choose whether “open ↗” links use internal (LAN) or external (Tailscale) URLs. Saved on this device."
          className="inline-flex items-center overflow-hidden rounded-md border border-zinc-800 bg-zinc-900/60 text-xs"
        >
          <button
            type="button"
            onClick={() => setLinkMode("internal")}
            aria-pressed={linkMode === "internal"}
            className={`px-2 py-1 font-medium transition-colors ${
              linkMode === "internal"
                ? "bg-amber-500/20 text-amber-300"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            LAN
          </button>
          <button
            type="button"
            onClick={() => setLinkMode("external")}
            aria-pressed={linkMode === "external"}
            className={`border-l border-zinc-800 px-2 py-1 font-medium transition-colors ${
              linkMode === "external"
                ? "bg-amber-500/20 text-amber-300"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            Tailscale
          </button>
        </div>

        <button
          type="button"
          onClick={() => (isEditing ? exitEditMode() : setIsEditing(true))}
          aria-pressed={isEditing}
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
            isEditing
              ? "border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
              : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
          }`}
        >
          {isEditing ? (
            <>
              <CheckIcon />
              Done
            </>
          ) : (
            <>
              <LayoutIcon />
              Edit layout
            </>
          )}
        </button>
      </div>
    ) : null;

  return (
    <div className="space-y-4">
      {autoRefresh && <AutoRefresh paused={isEditing} />}
      <StatusStrip services={services} trailing={trailingControls} />

      {isEditing && (
        <div
          role="region"
          aria-label="Layout editing controls"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2 text-amber-200">
            <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
            <p>
              <span className="font-medium text-amber-100">Editing layout.</span>{" "}
              <span className="text-amber-200/80">
                Drag tiles or use arrows to reorder, and toggle Small / Large to
                resize. Saved on this device.
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetLayout}
              disabled={!customized}
              className="rounded-md border border-zinc-700/80 bg-zinc-900/80 px-2.5 py-1 text-xs text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={exitEditMode}
              className="rounded-md bg-amber-500 px-3 py-1 text-xs font-medium text-zinc-950 transition-colors hover:bg-amber-400"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {tiles.length > 0 && (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setDropTarget(null);
            }
          }}
        >
          {tiles.map(({ id, size }, index) => {
            const meta = TILE_META[id];
            const content = slotById.get(id);
            if (!content) return null;

            const isDragging = draggingId === id;
            const activeDrop = dropTarget?.id === id ? dropTarget : null;

            return (
              <div
                key={id}
                data-tile={id}
                data-size={size}
                draggable={isEditing}
                onDragStart={
                  isEditing ? (e) => handleDragStart(e, id) : undefined
                }
                onDragOver={
                  isEditing ? (e) => handleDragOver(e, id, size) : undefined
                }
                onDrop={isEditing ? (e) => handleDrop(e, id) : undefined}
                onDragEnd={isEditing ? handleDragEnd : undefined}
                className={`group/tile relative flex flex-col ${
                  size === "large" ? "md:col-span-2" : ""
                } ${
                  isEditing
                    ? `cursor-grab rounded-xl border bg-zinc-900/70 transition-all active:cursor-grabbing ${
                        isDragging
                          ? "scale-[0.99] border-amber-500/60 opacity-40"
                          : activeDrop
                            ? "border-amber-400 ring-2 ring-amber-400/40"
                            : "border-amber-500/35 hover:border-amber-500/60"
                      }`
                    : ""
                }`}
              >
                {activeDrop && (
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute z-20 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.75)] ${
                      activeDrop.axis === "horizontal"
                        ? activeDrop.position === "before"
                          ? "inset-y-2 -left-2.5 w-1"
                          : "inset-y-2 -right-2.5 w-1"
                        : activeDrop.position === "before"
                          ? "inset-x-2 -top-2.5 h-1"
                          : "inset-x-2 -bottom-2.5 h-1"
                    }`}
                  />
                )}

                {isEditing && (
                  <div
                    className="flex items-center justify-between gap-2 rounded-t-[11px] border-b border-zinc-800/90 bg-zinc-900/95 px-3 py-1.5 text-xs"
                    onPointerDown={(e) => {
                      suppressDragRef.current = Boolean(
                        (e.target as HTMLElement).closest("button"),
                      );
                    }}
                    onPointerUp={() => {
                      suppressDragRef.current = false;
                    }}
                    onPointerCancel={() => {
                      suppressDragRef.current = false;
                    }}
                  >
                    <div className="flex min-w-0 items-center gap-1.5 text-zinc-300">
                      <GripIcon />
                      <span className="truncate font-medium">{meta.label}</span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="inline-flex items-center overflow-hidden rounded-md border border-zinc-800 bg-zinc-950/70">
                        <button
                          type="button"
                          draggable={false}
                          onClick={() => nudgeTile(id, -1)}
                          disabled={index === 0}
                          aria-label={`Move ${meta.label} earlier`}
                          title="Move earlier"
                          className="px-1.5 py-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowLeftIcon />
                        </button>
                        <button
                          type="button"
                          draggable={false}
                          onClick={() => nudgeTile(id, 1)}
                          disabled={index === tiles.length - 1}
                          aria-label={`Move ${meta.label} later`}
                          title="Move later"
                          className="border-l border-zinc-800 px-1.5 py-1 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <ArrowRightIcon />
                        </button>
                      </div>

                      <div
                        role="group"
                        aria-label={`${meta.label} size`}
                        className="inline-flex items-center overflow-hidden rounded-md border border-zinc-800 bg-zinc-950/70 text-[11px]"
                      >
                        <button
                          type="button"
                          draggable={false}
                          onClick={() => setTileSize(id, "small")}
                          aria-pressed={size === "small"}
                          className={`px-2 py-0.5 transition-colors ${
                            size === "small"
                              ? "bg-amber-500/20 font-medium text-amber-300"
                              : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                          }`}
                        >
                          Small
                        </button>
                        <button
                          type="button"
                          draggable={false}
                          onClick={() => setTileSize(id, "large")}
                          aria-pressed={size === "large"}
                          className={`border-l border-zinc-800 px-2 py-0.5 transition-colors ${
                            size === "large"
                              ? "bg-amber-500/20 font-medium text-amber-300"
                              : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                          }`}
                        >
                          Large
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div
                  className={
                    isEditing
                      ? "pointer-events-none flex-1 select-none opacity-90 [&>section]:rounded-t-none [&>section]:border-0 [&>section]:bg-transparent"
                      : "flex-1"
                  }
                >
                  {content}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LayoutIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className="h-3.5 w-3.5"
    >
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="12" height="5" rx="1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
    >
      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
    </svg>
  );
}

function GripIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="currentColor"
      className="h-3.5 w-3.5 shrink-0 text-zinc-500"
    >
      <circle cx="5.5" cy="4" r="1.2" />
      <circle cx="10.5" cy="4" r="1.2" />
      <circle cx="5.5" cy="8" r="1.2" />
      <circle cx="10.5" cy="8" r="1.2" />
      <circle cx="5.5" cy="12" r="1.2" />
      <circle cx="10.5" cy="12" r="1.2" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3"
    >
      <path d="M10 3.5 5.5 8 10 12.5" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3 w-3"
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}
