import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildWeatherForecast,
  classifyWeatherIcon,
  degreesToCompass,
  parseCoordinates,
  parseDailyPeriods,
  parseWeatherLocationInput,
  parseZipCode,
  toFahrenheit,
  toMph,
} from "./parse.ts";

describe("weather parser", () => {
  it("parses and rounds coordinates cleanly", () => {
    assert.deepEqual(parseCoordinates("39.099727, -94.578567"), {
      lat: 39.0997,
      lon: -94.5786,
    });
    assert.deepEqual(parseCoordinates("41.8781 -87.6298"), {
      lat: 41.8781,
      lon: -87.6298,
    });
    assert.equal(parseCoordinates("95, -94"), null);
    assert.equal(parseCoordinates("39, -200"), null);
    assert.equal(parseCoordinates("Kansas City"), null);
    assert.equal(parseCoordinates(""), null);
  });

  it("parses US ZIP codes and combined location inputs", () => {
    assert.equal(parseZipCode("64106"), "64106");
    assert.equal(parseZipCode(" 64106-1234 "), "64106");
    assert.equal(parseZipCode("6410"), null);
    assert.equal(parseZipCode("abcde"), null);

    assert.deepEqual(parseWeatherLocationInput("64106"), {
      kind: "zip",
      zip: "64106",
    });
    assert.deepEqual(parseWeatherLocationInput("39.0997, -94.5786"), {
      kind: "coords",
      lat: 39.0997,
      lon: -94.5786,
    });
    assert.equal(parseWeatherLocationInput("not a place"), null);
  });

  it("converts NWS observation units accurately", () => {
    assert.equal(toFahrenheit({ unitCode: "wmoUnit:degC", value: 0 }), 32);
    assert.equal(toFahrenheit({ unitCode: "wmoUnit:degC", value: 20 }), 68);
    assert.equal(toFahrenheit({ unitCode: "wmoUnit:degF", value: 72.4 }), 72);
    assert.equal(toFahrenheit({ unitCode: "wmoUnit:degC", value: null }), undefined);

    assert.equal(toMph({ unitCode: "wmoUnit:km_h-1", value: 16.0934 }), 10);
    assert.equal(toMph({ unitCode: "wmoUnit:m_s-1", value: 4.47 }), 10);

    assert.equal(degreesToCompass({ value: 0 }), "N");
    assert.equal(degreesToCompass({ value: 45 }), "NE");
    assert.equal(degreesToCompass({ value: 225 }), "SW");
    assert.equal(degreesToCompass({ value: 350 }), "N");
  });

  it("classifies NWS icons and conditions into semantic icons", () => {
    assert.equal(
      classifyWeatherIcon(
        "https://api.weather.gov/icons/land/day/tsra_hi,40?size=medium",
        "Chance Thunderstorms",
        true,
      ),
      "thunderstorm",
    );
    assert.equal(
      classifyWeatherIcon(
        "https://api.weather.gov/icons/land/night/sct?size=medium",
        "Partly Cloudy",
        false,
      ),
      "partly-cloudy-night",
    );
    assert.equal(
      classifyWeatherIcon(undefined, "Light Snow Showers", true),
      "snow",
    );
    assert.equal(
      classifyWeatherIcon(undefined, "Clear", false),
      "clear-night",
    );
  });

  it("pairs daytime and nighttime periods into 7 days, including evening starts", () => {
    const periods = [
      {
        name: "Tonight",
        startTime: "2026-12-28T18:00:00-06:00",
        isDaytime: false,
        temperature: 28,
        temperatureUnit: "F",
        probabilityOfPrecipitation: { value: 10 },
        windSpeed: "5 mph",
        windDirection: "NW",
        shortForecast: "Partly Cloudy",
        detailedForecast: "Partly cloudy, with a low around 28.",
      },
      {
        name: "Tuesday",
        startTime: "2026-12-29T06:00:00-06:00",
        isDaytime: true,
        temperature: 46,
        temperatureUnit: "F",
        probabilityOfPrecipitation: { value: 20 },
        windSpeed: "10 mph",
        windDirection: "S",
        shortForecast: "Mostly Sunny",
        detailedForecast: "Mostly sunny, with a high near 46.",
      },
      {
        name: "Tuesday Night",
        startTime: "2026-12-29T18:00:00-06:00",
        isDaytime: false,
        temperature: 33,
        temperatureUnit: "F",
        probabilityOfPrecipitation: { value: 40 },
        windSpeed: "8 mph",
        windDirection: "SW",
        shortForecast: "Chance Rain",
        detailedForecast: "A chance of rain after midnight. Low around 33.",
      },
    ];

    const days = parseDailyPeriods(periods);
    assert.equal(days.length, 2);
    assert.equal(days[0].name, "Tonight");
    assert.equal(days[0].highF, undefined);
    assert.equal(days[0].lowF, 28);
    assert.equal(days[0].night?.detailedForecast, "Partly cloudy, with a low around 28.");

    assert.equal(days[1].name, "Tuesday");
    assert.equal(days[1].highF, 46);
    assert.equal(days[1].lowF, 33);
    assert.equal(days[1].precipChance, 40);
    assert.equal(days[1].day?.tempF, 46);
    assert.equal(days[1].night?.tempF, 33);
  });

  it("builds a complete forecast and falls back to hourly when station temp is null", () => {
    const forecast = buildWeatherForecast({
      location: { name: "Demo City, US", city: "Demo City", state: "US" },
      observation: {
        properties: {
          timestamp: "2026-12-28T20:00:00Z",
          textDescription: "",
          temperature: { unitCode: "wmoUnit:degC", value: null },
        },
      },
      forecast: {
        properties: {
          periods: [
            {
              name: "This Afternoon",
              startTime: "2026-12-28T13:00:00-06:00",
              isDaytime: true,
              temperature: 52,
              temperatureUnit: "F",
              probabilityOfPrecipitation: { value: 15 },
              windSpeed: "10 mph",
              windDirection: "NW",
              shortForecast: "Partly Sunny",
              detailedForecast: "Partly sunny with a high near 52.",
            },
            {
              name: "Tonight",
              startTime: "2026-12-28T18:00:00-06:00",
              isDaytime: false,
              temperature: 31,
              temperatureUnit: "F",
              probabilityOfPrecipitation: { value: 5 },
              windSpeed: "5 mph",
              windDirection: "W",
              shortForecast: "Mostly Clear",
              detailedForecast: "Mostly clear with a low around 31.",
            },
          ],
        },
      },
      hourly: {
        properties: {
          periods: [
            {
              startTime: "2026-12-28T14:00:00-06:00",
              isDaytime: true,
              temperature: 48,
              temperatureUnit: "F",
              probabilityOfPrecipitation: { value: 10 },
              relativeHumidity: { value: 55 },
              windSpeed: "8 mph",
              windDirection: "NW",
              shortForecast: "Partly Sunny",
            },
          ],
        },
      },
      alerts: {
        features: [
          {
            id: "a1",
            properties: {
              event: "Wind Advisory",
              severity: "Moderate",
              headline: "Wind Advisory in effect until 6 PM",
              description: "Gusts up to 45 mph expected.",
              expires: "2026-12-29T00:00:00Z",
            },
          },
        ],
      },
      now: new Date("2026-12-28T20:15:00Z"),
    });

    assert.equal(forecast.current.tempF, 48);
    assert.equal(forecast.current.condition, "Partly Sunny");
    assert.equal(forecast.current.highF, 52);
    assert.equal(forecast.current.lowF, 31);
    assert.equal(forecast.current.windSpeedMph, 8);
    assert.equal(forecast.current.windDirection, "NW");
    assert.equal(forecast.daily[0].name, "Today");
    assert.equal(forecast.alerts.length, 1);
    assert.equal(forecast.alerts[0].severity, "moderate");
  });
});
