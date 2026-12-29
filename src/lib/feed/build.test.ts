import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { WeatherForecast } from "../integrations/weather/types.ts";
import { buildFeed, type FeedSources } from "./build.ts";

// The TV app's tests and screenshots read these same files, so they have to be
// exactly what the server sends. After an intended change:
//   node --test src/lib/feed/build.test.ts   with UPDATE_FIXTURE=1 set
const FIXTURE = new URL(
  "../../../android-tv/app/src/test/resources/dashboard.json",
  import.meta.url,
);
const WEATHER_FIXTURE = new URL(
  "../../../android-tv/app/src/test/resources/weather.json",
  import.meta.url,
);

const NOW = new Date("2026-12-25T18:00:00Z");
const down = { status: "unreachable", error: "Timed out." } as const;
const off = { status: "disabled" } as const;

const DEMO_WEATHER: WeatherForecast = {
  location: {
    name: "Demo City, US",
    city: "Demo City",
    state: "US",
    timeZone: "America/New_York",
    stationId: "KDMO",
    stationName: "Demo Municipal Airport",
    office: "DMO",
  },
  updatedAt: "2026-12-25T18:00:00.000Z",
  current: {
    tempF: 44,
    feelsLikeF: 39,
    condition: "Partly Cloudy",
    icon: "partly-cloudy-day",
    isDaytime: true,
    highF: 48,
    lowF: 30,
    precipChance: 20,
    humidityPercent: 58,
    windSpeedMph: 11,
    windDirection: "NW",
    windGustMph: 18,
    dewpointF: 31,
    pressureInHg: 30.12,
    visibilityMiles: 10,
    observedAt: "2026-12-25T17:53:00Z",
  },
  alerts: [
    {
      id: "demo-alert-1",
      event: "Wind Advisory",
      severity: "moderate",
      headline: "Wind Advisory in effect until 7 PM EST",
      description:
        "Northwest winds 15 to 25 mph with gusts up to 40 mph expected across the metro area.",
      instruction:
        "Secure outdoor objects that could be blown around by gusty winds.",
      onset: "2026-12-25T15:00:00-05:00",
      expires: "2026-12-26T00:00:00Z",
    },
  ],
  hourly: [
    {
      startTime: "2026-12-25T13:00:00-05:00",
      tempF: 44,
      condition: "Partly Cloudy",
      icon: "partly-cloudy-day",
      isDaytime: true,
      precipChance: 20,
      windSpeed: "11 mph",
      windDirection: "NW",
      humidityPercent: 58,
    },
    {
      startTime: "2026-12-25T14:00:00-05:00",
      tempF: 46,
      condition: "Partly Sunny",
      icon: "partly-cloudy-day",
      isDaytime: true,
      precipChance: 15,
      windSpeed: "12 mph",
      windDirection: "NW",
      humidityPercent: 54,
    },
    {
      startTime: "2026-12-25T15:00:00-05:00",
      tempF: 48,
      condition: "Partly Sunny",
      icon: "partly-cloudy-day",
      isDaytime: true,
      precipChance: 10,
      windSpeed: "12 mph",
      windDirection: "NW",
      humidityPercent: 52,
    },
    {
      startTime: "2026-12-25T16:00:00-05:00",
      tempF: 46,
      condition: "Mostly Cloudy",
      icon: "cloudy",
      isDaytime: true,
      precipChance: 25,
      windSpeed: "10 mph",
      windDirection: "NW",
      humidityPercent: 56,
    },
    {
      startTime: "2026-12-25T17:00:00-05:00",
      tempF: 42,
      condition: "Chance Showers",
      icon: "showers",
      isDaytime: true,
      precipChance: 40,
      windSpeed: "9 mph",
      windDirection: "NW",
      humidityPercent: 65,
    },
    {
      startTime: "2026-12-25T18:00:00-05:00",
      tempF: 39,
      condition: "Light Rain",
      icon: "rain",
      isDaytime: false,
      precipChance: 55,
      windSpeed: "8 mph",
      windDirection: "N",
      humidityPercent: 72,
    },
    {
      startTime: "2026-12-25T19:00:00-05:00",
      tempF: 36,
      condition: "Mostly Cloudy",
      icon: "cloudy",
      isDaytime: false,
      precipChance: 20,
      windSpeed: "7 mph",
      windDirection: "N",
      humidityPercent: 74,
    },
    {
      startTime: "2026-12-25T20:00:00-05:00",
      tempF: 34,
      condition: "Partly Cloudy",
      icon: "partly-cloudy-night",
      isDaytime: false,
      precipChance: 10,
      windSpeed: "6 mph",
      windDirection: "NW",
      humidityPercent: 73,
    },
    {
      startTime: "2026-12-25T21:00:00-05:00",
      tempF: 33,
      condition: "Mostly Clear",
      icon: "clear-night",
      isDaytime: false,
      precipChance: 5,
      windSpeed: "5 mph",
      windDirection: "NW",
      humidityPercent: 71,
    },
    {
      startTime: "2026-12-25T22:00:00-05:00",
      tempF: 32,
      condition: "Clear",
      icon: "clear-night",
      isDaytime: false,
      precipChance: 0,
      windSpeed: "5 mph",
      windDirection: "W",
      humidityPercent: 70,
    },
    {
      startTime: "2026-12-25T23:00:00-05:00",
      tempF: 31,
      condition: "Clear",
      icon: "clear-night",
      isDaytime: false,
      precipChance: 0,
      windSpeed: "5 mph",
      windDirection: "W",
      humidityPercent: 70,
    },
    {
      startTime: "2026-12-26T00:00:00-05:00",
      tempF: 30,
      condition: "Clear",
      icon: "clear-night",
      isDaytime: false,
      precipChance: 0,
      windSpeed: "4 mph",
      windDirection: "W",
      humidityPercent: 69,
    },
  ],
  daily: [
    {
      id: "2026-12-25",
      name: "Today",
      date: "2026-12-25",
      highF: 48,
      lowF: 30,
      condition: "Partly Sunny",
      icon: "partly-cloudy-day",
      precipChance: 40,
      windSummary: "12 mph NW",
      day: {
        name: "This Afternoon",
        tempF: 48,
        condition: "Partly Sunny",
        icon: "partly-cloudy-day",
        isDaytime: true,
        precipChance: 20,
        windSpeed: "10 to 15 mph",
        windDirection: "NW",
        detailedForecast:
          "Partly sunny with a brief late-afternoon shower possible. High near 48. Northwest wind 10 to 15 mph, with gusts as high as 25 mph.",
      },
      night: {
        name: "Tonight",
        tempF: 30,
        condition: "Mostly Clear",
        icon: "clear-night",
        isDaytime: false,
        precipChance: 40,
        windSpeed: "5 to 10 mph",
        windDirection: "NW",
        detailedForecast:
          "A chance of light rain before 7pm, then clearing overnight. Low around 30. Northwest wind 5 to 10 mph.",
      },
    },
    {
      id: "2026-12-26",
      name: "Saturday",
      date: "2026-12-26",
      highF: 52,
      lowF: 35,
      condition: "Sunny",
      icon: "clear-day",
      precipChance: 5,
      windSummary: "8 mph SW",
      day: {
        name: "Saturday",
        tempF: 52,
        condition: "Sunny",
        icon: "clear-day",
        isDaytime: true,
        precipChance: 5,
        windSpeed: "8 mph",
        windDirection: "SW",
        detailedForecast:
          "Sunny and crisp, with a high near 52. Southwest wind around 8 mph.",
      },
      night: {
        name: "Saturday Night",
        tempF: 35,
        condition: "Partly Cloudy",
        icon: "partly-cloudy-night",
        isDaytime: false,
        precipChance: 10,
        windSpeed: "6 mph",
        windDirection: "S",
        detailedForecast:
          "Partly cloudy, with a low around 35. South wind around 6 mph.",
      },
    },
    {
      id: "2026-12-27",
      name: "Sunday",
      date: "2026-12-27",
      highF: 49,
      lowF: 38,
      condition: "Rain Likely",
      icon: "rain",
      precipChance: 70,
      windSummary: "14 mph S",
      day: {
        name: "Sunday",
        tempF: 49,
        condition: "Rain Likely",
        icon: "rain",
        isDaytime: true,
        precipChance: 70,
        windSpeed: "14 mph",
        windDirection: "S",
        detailedForecast:
          "Rain likely, mainly after noon. Cloudy, with a high near 49. South wind around 14 mph. Chance of precipitation is 70%.",
      },
      night: {
        name: "Sunday Night",
        tempF: 38,
        condition: "Showers Likely",
        icon: "showers",
        isDaytime: false,
        precipChance: 60,
        windSpeed: "12 mph",
        windDirection: "SW",
        detailedForecast:
          "Showers likely before midnight, then scattered showers. Low around 38.",
      },
    },
    {
      id: "2026-12-28",
      name: "Monday",
      date: "2026-12-28",
      highF: 41,
      lowF: 26,
      condition: "Chance Snow",
      icon: "snow",
      precipChance: 45,
      windSummary: "15 mph NW",
      day: {
        name: "Monday",
        tempF: 41,
        condition: "Chance Snow",
        icon: "snow",
        isDaytime: true,
        precipChance: 45,
        windSpeed: "15 mph",
        windDirection: "NW",
        detailedForecast:
          "A chance of light snow showers and flurries. Breezy and cooler, with a high near 41.",
      },
      night: {
        name: "Monday Night",
        tempF: 26,
        condition: "Mostly Clear",
        icon: "clear-night",
        isDaytime: false,
        precipChance: 15,
        windSpeed: "9 mph",
        windDirection: "NW",
        detailedForecast: "Mostly clear and cold, with a low around 26.",
      },
    },
    {
      id: "2026-12-29",
      name: "Tuesday",
      date: "2026-12-29",
      highF: 38,
      lowF: 24,
      condition: "Mostly Sunny",
      icon: "clear-day",
      precipChance: 0,
      windSummary: "7 mph W",
      day: {
        name: "Tuesday",
        tempF: 38,
        condition: "Mostly Sunny",
        icon: "clear-day",
        isDaytime: true,
        precipChance: 0,
        windSpeed: "7 mph",
        windDirection: "W",
        detailedForecast: "Mostly sunny, with a high near 38.",
      },
      night: {
        name: "Tuesday Night",
        tempF: 24,
        condition: "Clear",
        icon: "clear-night",
        isDaytime: false,
        precipChance: 0,
        windSpeed: "5 mph",
        windDirection: "SW",
        detailedForecast: "Clear, with a low around 24.",
      },
    },
    {
      id: "2026-12-30",
      name: "Wednesday",
      date: "2026-12-30",
      highF: 45,
      lowF: 31,
      condition: "Partly Sunny",
      icon: "partly-cloudy-day",
      precipChance: 10,
      windSummary: "9 mph S",
      day: {
        name: "Wednesday",
        tempF: 45,
        condition: "Partly Sunny",
        icon: "partly-cloudy-day",
        isDaytime: true,
        precipChance: 10,
        windSpeed: "9 mph",
        windDirection: "S",
        detailedForecast: "Partly sunny, with a high near 45.",
      },
      night: {
        name: "Wednesday Night",
        tempF: 31,
        condition: "Partly Cloudy",
        icon: "partly-cloudy-night",
        isDaytime: false,
        precipChance: 15,
        windSpeed: "8 mph",
        windDirection: "S",
        detailedForecast: "Partly cloudy, with a low around 31.",
      },
    },
    {
      id: "2026-12-31",
      name: "Thursday",
      date: "2026-12-31",
      highF: 50,
      lowF: 34,
      condition: "Mostly Sunny",
      icon: "clear-day",
      precipChance: 10,
      windSummary: "10 mph SW",
      day: {
        name: "Thursday",
        tempF: 50,
        condition: "Mostly Sunny",
        icon: "clear-day",
        isDaytime: true,
        precipChance: 10,
        windSpeed: "10 mph",
        windDirection: "SW",
        detailedForecast: "Mostly sunny and mild for New Year's Eve, high near 50.",
      },
      night: {
        name: "Thursday Night",
        tempF: 34,
        condition: "Mostly Clear",
        icon: "clear-night",
        isDaytime: false,
        precipChance: 10,
        windSpeed: "7 mph",
        windDirection: "SW",
        detailedForecast: "Mostly clear overnight, low around 34.",
      },
    },
  ],
};

const NOTHING: FeedSources = {
  activity: off,
  weather: off,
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
  weather: {
    status: "ok",
    data: DEMO_WEATHER,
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

    const weatherJson = JSON.stringify(DEMO_WEATHER, null, 2) + "\n";
    if (process.env.UPDATE_FIXTURE) writeFileSync(WEATHER_FIXTURE, weatherJson);
    assert.deepEqual(
      JSON.parse(weatherJson),
      JSON.parse(readFileSync(WEATHER_FIXTURE, "utf8")),
    );
  });

  it("wires weather summary cards to open the TV weather destination", () => {
    const weatherSection = only({ weather: DEMO.weather });
    assert.equal(weatherSection.id, "weather");
    assert.ok(weatherSection.items.length >= 3);
    assert.ok(weatherSection.items.every((i) => i.destination === "weather"));
    assert.equal(weatherSection.items[0].title, "44° · Partly Cloudy");
    assert.equal(weatherSection.items[1].title, "Wind Advisory");
    assert.equal(weatherSection.items[1].tone, "warning");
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
