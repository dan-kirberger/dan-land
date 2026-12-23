import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TILE_META,
  isLayoutCustomized,
  mergeVisibleOrder,
  moveTileByOffset,
  moveTileRelative,
  parseStoredLayout,
  resolveLayout,
  type TileId,
} from "./layout.ts";

describe("dashboard layout helpers", () => {
  it("parses valid stored layouts and filters invalid entries", () => {
    const raw = JSON.stringify({
      version: 1,
      order: ["radarr", "unknown-tile", "radarr", "workhorse"],
      sizes: {
        "tautulli-recently-added": "small",
        radarr: "large",
        sonarr: "giant",
        bogus: "large",
      },
    });
    assert.deepEqual(parseStoredLayout(raw), {
      version: 1,
      order: ["radarr", "workhorse"],
      sizes: {
        "tautulli-recently-added": "small",
        radarr: "large",
      },
    });
  });

  it("returns null for corrupt or unsupported stored layouts", () => {
    assert.equal(parseStoredLayout(null), null);
    assert.equal(parseStoredLayout("{not-json"), null);
    assert.equal(parseStoredLayout(JSON.stringify({ version: 2 })), null);
  });

  it("resolves enabled tiles with saved order, sizes, and newly enabled defaults", () => {
    const enabled: TileId[] = [
      "workhorse",
      "tautulli-recently-added",
      "radarr",
      "sonarr",
    ];
    const stored = {
      version: 1 as const,
      order: ["radarr", "studio", "workhorse"] as TileId[],
      sizes: {
        "tautulli-recently-added": "small" as const,
        radarr: "large" as const,
      },
    };
    const resolved = resolveLayout(enabled, stored);
    assert.deepEqual(resolved, [
      { id: "radarr", size: "large" },
      { id: "workhorse", size: "small" },
      { id: "tautulli-recently-added", size: "small" },
      { id: "sonarr", size: "small" },
    ]);
    assert.equal(isLayoutCustomized(enabled, resolved), true);
  });

  it("detects default layout as not customized", () => {
    const enabled: TileId[] = ["workhorse", "tautulli-recently-added", "radarr"];
    const resolved = resolveLayout(enabled, null);
    assert.equal(resolved[1].size, TILE_META["tautulli-recently-added"].defaultSize);
    assert.equal(isLayoutCustomized(enabled, resolved), false);
  });

  it("preserves hidden tiles when merging a reordered visible list", () => {
    const previous: TileId[] = ["workhorse", "radarr", "studio", "sonarr"];
    const nextVisible: TileId[] = ["sonarr", "workhorse"];
    assert.deepEqual(mergeVisibleOrder(previous, nextVisible), [
      "sonarr",
      "radarr",
      "studio",
      "workhorse",
    ]);
  });

  it("nudges tiles earlier and later within bounds", () => {
    const order: TileId[] = ["workhorse", "studio", "radarr"];
    assert.deepEqual(moveTileByOffset(order, "workhorse", -1), order);
    assert.deepEqual(moveTileByOffset(order, "radarr", 1), order);
    assert.deepEqual(moveTileByOffset(order, "studio", -1), [
      "studio",
      "workhorse",
      "radarr",
    ]);
    assert.deepEqual(moveTileByOffset(order, "studio", 1), [
      "workhorse",
      "radarr",
      "studio",
    ]);
  });

  it("moves tiles before or after a target cleanly", () => {
    const order: TileId[] = ["workhorse", "studio", "radarr", "sonarr"];
    assert.deepEqual(moveTileRelative(order, "workhorse", "radarr", "before"), [
      "studio",
      "workhorse",
      "radarr",
      "sonarr",
    ]);
    assert.deepEqual(moveTileRelative(order, "workhorse", "radarr", "after"), [
      "studio",
      "radarr",
      "workhorse",
      "sonarr",
    ]);
    assert.deepEqual(moveTileRelative(order, "sonarr", "studio", "before"), [
      "workhorse",
      "sonarr",
      "studio",
      "radarr",
    ]);
    assert.deepEqual(moveTileRelative(order, "sonarr", "studio", "after"), [
      "workhorse",
      "studio",
      "sonarr",
      "radarr",
    ]);
  });
});
