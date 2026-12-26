import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, it } from "node:test";
import { buildFeed, type FeedSources } from "./build.ts";

// The TV app's tests and screenshots read this same file, so it has to be
// exactly what the server sends. After an intended change:
//   node --test src/lib/feed/build.test.ts   with UPDATE_FIXTURE=1 set
const FIXTURE = new URL(
  "../../../android-tv/app/src/test/resources/dashboard.json",
  import.meta.url,
);

const NOW = new Date("2026-12-25T18:00:00Z");
const down = { status: "unreachable", error: "Timed out." } as const;
const off = { status: "disabled" } as const;

const NOTHING: FeedSources = {
  activity: off,
  unraid: off,
  workhorse: off,
  printers: off,
  downloads: off,
  movies: off,
  episodes: off,
  requests: off,
  recent: off,
};

const DEMO: FeedSources = {
  activity: {
    status: "ok",
    data: [
      {
        id: "1",
        user: "Alex",
        title: "Big Buck Bunny",
        mediaType: "movie",
        state: "playing",
        progressPercent: 42,
        transcodeDecision: "direct play",
        thumb: "/library/metadata/1/thumb/1",
      },
      {
        id: "2",
        user: "Sam",
        title: "Demo Show - S1E4 - The One With the Very Long Episode Title",
        mediaType: "episode",
        state: "paused",
        progressPercent: 77,
        transcodeDecision: "transcode",
      },
    ],
  },
  unraid: {
    status: "ok",
    data: {
      hostname: "demo-nas",
      cpuPercent: 12.4,
      ramPercent: 38,
      arrayState: "STARTED",
      arrayHealth: "parity",
      arrayUsedBytes: 12 * 1024 ** 4,
      arrayTotalBytes: 20 * 1024 ** 4,
      parityCheck: {
        status: "RUNNING",
        running: true,
        paused: false,
        progress: 63.2,
      },
      gpus: [],
      disks: [],
      diskAlerts: 0,
      spinningDisks: 4,
    },
  },
  workhorse: {
    status: "ok",
    data: {
      ok: true,
      state: "working",
      gpuUtil: 91,
      vramUsedGb: 17.6,
      vramTotalGb: 32,
      runningTask: "caption",
      queued: 3,
      done: 12,
      loadedModels: [],
      agentOffline: false,
    },
  },
  printers: {
    status: "ok",
    data: [
      {
        online: true,
        name: "Demo printer",
        state: "printing",
        stage: "Printing",
        jobName: "Cable clip",
        percentage: 58,
        remainingMin: 74,
        temps: [],
        alertCount: 0,
      },
      { online: false, name: "Spare printer", reason: "Turned off" },
    ],
  },
  downloads: {
    status: "ok",
    data: {
      paused: false,
      speed: "24.1 M",
      slots: [
        {
          filename: "ubuntu-26.04-desktop-amd64",
          status: "Downloading",
          percentage: 35,
          timeleft: "0:04:10",
          sizeLeftMb: 3900,
        },
        {
          filename: "debian-13-netinst",
          status: "Queued",
          percentage: 0,
          timeleft: "0:05:02",
          sizeLeftMb: 780,
        },
      ],
    },
  },
  movies: {
    status: "ok",
    data: [
      { id: 7, title: "Demo Movie", releaseDate: "2026-12-28T00:00:00Z" },
    ],
  },
  episodes: {
    status: "ok",
    data: [
      {
        id: 7,
        series: "Demo Show",
        episodeLabel: "S1E5",
        title: "Pilot, Again",
        airDate: "2026-12-27T01:00:00Z",
      },
      {
        id: 8,
        series: "Another Demo",
        episodeLabel: "S2E1",
        title: "Return",
        airDate: "2026-12-30T02:00:00Z",
      },
    ],
  },
  requests: down,
  recent: {
    status: "ok",
    data: Array.from({ length: 8 }, (_, i) => ({
      id: String(100 + i),
      title: `Demo Title ${i + 1}`,
      mediaType: "movie",
      year: 2019 + i,
      addedAt: 0,
      thumb: `/library/metadata/${100 + i}/thumb/1`,
    })),
  },
};

const sectionIds = (sources: Partial<FeedSources>) =>
  buildFeed({ ...NOTHING, ...sources }, NOW).sections.map((s) => s.id);
const only = (sources: Partial<FeedSources>) =>
  buildFeed({ ...NOTHING, ...sources }, NOW).sections[0];

describe("dashboard feed", () => {
  it("matches the fixture the TV app is tested against", () => {
    const json = JSON.stringify(buildFeed(DEMO, NOW), null, 2) + "\n";
    if (process.env.UPDATE_FIXTURE) writeFileSync(FIXTURE, json);
    assert.deepEqual(
      JSON.parse(json),
      JSON.parse(readFileSync(FIXTURE, "utf8")),
    );
  });

  it("leaves out services that aren't configured", () => {
    assert.deepEqual(sectionIds({}), []);
    assert.deepEqual(sectionIds({ printers: down }), ["systems"]);
  });

  it("doesn't claim a section is empty when its service is down", () => {
    assert.deepEqual(only({ activity: down }).messages, [
      "Tautulli: Timed out.",
    ]);
    assert.deepEqual(only({ activity: { status: "ok", data: [] } }).messages, [
      "Nothing playing",
    ]);
  });

  it("keeps showing one service when the other in its section is down", () => {
    const { items, messages } = only({ movies: down, episodes: DEMO.episodes });
    assert.equal(items.length, 2);
    assert.deepEqual(messages, ["Radarr: Timed out."]);
  });

  it("orders upcoming releases by date across Radarr and Sonarr", () => {
    const { items } = only({ movies: DEMO.movies, episodes: DEMO.episodes });
    assert.deepEqual(
      items.map((i) => i.id),
      ["episode-7", "movie-7", "episode-8"],
    );
  });

  it("sends movie releases as plain dates, so time zones can't shift them", () => {
    assert.equal(only({ movies: DEMO.movies }).items[0].date, "2026-12-28");
  });

  it("flags disk alerts without hiding a worse array state", () => {
    assert.ok(DEMO.unraid.status === "ok");
    const { data } = DEMO.unraid;
    const tone = (arrayHealth: "started" | "degraded") =>
      only({
        unraid: { status: "ok", data: { ...data, arrayHealth, diskAlerts: 1 } },
      }).items[0].tone;
    assert.equal(tone("started"), "warning");
    assert.equal(tone("degraded"), "bad");
  });
});
