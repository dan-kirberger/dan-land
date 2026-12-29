// Pure NWS response parsers and helpers. No server-only imports so node --test
// can exercise them directly.

import type {
  AlertSeverity,
  CurrentWeather,
  DailyForecast,
  ForecastHalfDay,
  HourlyForecast,
  WeatherAlert,
  WeatherForecast,
  WeatherIcon,
  WeatherLocation,
} from "./types.ts";

export interface WeatherCoords {
  lat: number;
  lon: number;
}

export type ParsedWeatherLocation =
  | { kind: "zip"; zip: string }
  | { kind: "coords"; lat: number; lon: number };

/** Parses a 5-digit US ZIP code (also accepts ZIP+4 and returns the 5 digits). */
export function parseZipCode(input: string): string | null {
  const match = input.trim().match(/^(\d{5})(?:-\d{4})?$/);
  return match ? match[1] : null;
}

/**
 * Parses "lat, lon" (or "lat lon") coordinates and rounds to 4 decimal places
 * as NWS recommends (~11m precision, avoids redirect hops).
 */
export function parseCoordinates(input: string): WeatherCoords | null {
  const cleaned = input.trim();
  if (!cleaned || cleaned.length > 80) return null;
  const match = cleaned.match(
    /^([+-]?\d+(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)$/,
  );
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {
    lat: Math.round(lat * 10000) / 10000,
    lon: Math.round(lon * 10000) / 10000,
  };
}

/** Accepts either a 5-digit US ZIP code or "lat, lon" coordinates. */
export function parseWeatherLocationInput(
  input: string,
): ParsedWeatherLocation | null {
  const zip = parseZipCode(input);
  if (zip) return { kind: "zip", zip };
  const coords = parseCoordinates(input);
  if (coords) return { kind: "coords", ...coords };
  return null;
}

export function formatCoordinates(coords: WeatherCoords): string {
  return `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`;
}

// --- NWS raw payload shapes (only fields we read) ---

export interface NwsQuantitativeValue {
  unitCode?: string | null;
  value?: number | null;
}

export interface NwsPointsResponse {
  properties?: {
    gridId?: string;
    gridX?: number;
    gridY?: number;
    forecast?: string;
    forecastHourly?: string;
    observationStations?: string;
    timeZone?: string;
    relativeLocation?: {
      properties?: {
        city?: string;
        state?: string;
      };
    };
  };
}

export interface NwsStationsResponse {
  features?: Array<{
    properties?: {
      stationIdentifier?: string;
      name?: string;
    };
  }>;
}

export interface NwsObservationResponse {
  properties?: {
    timestamp?: string;
    textDescription?: string | null;
    icon?: string | null;
    temperature?: NwsQuantitativeValue | null;
    dewpoint?: NwsQuantitativeValue | null;
    windDirection?: NwsQuantitativeValue | null;
    windSpeed?: NwsQuantitativeValue | null;
    windGust?: NwsQuantitativeValue | null;
    barometricPressure?: NwsQuantitativeValue | null;
    visibility?: NwsQuantitativeValue | null;
    relativeHumidity?: NwsQuantitativeValue | null;
    windChill?: NwsQuantitativeValue | null;
    heatIndex?: NwsQuantitativeValue | null;
  };
}

export interface NwsForecastPeriod {
  number?: number;
  name?: string;
  startTime?: string;
  endTime?: string;
  isDaytime?: boolean;
  temperature?: number;
  temperatureUnit?: string;
  probabilityOfPrecipitation?: NwsQuantitativeValue | null;
  relativeHumidity?: NwsQuantitativeValue | null;
  windSpeed?: string;
  windDirection?: string;
  icon?: string | null;
  shortForecast?: string;
  detailedForecast?: string;
}

export interface NwsForecastResponse {
  properties?: {
    updated?: string;
    updateTime?: string;
    periods?: NwsForecastPeriod[];
  };
}

export interface NwsAlertsResponse {
  features?: Array<{
    id?: string;
    properties?: {
      id?: string;
      event?: string;
      severity?: string;
      headline?: string | null;
      description?: string | null;
      instruction?: string | null;
      onset?: string | null;
      expires?: string | null;
    };
  }>;
}

// --- Unit conversions ---

export function toFahrenheit(
  q: NwsQuantitativeValue | null | undefined,
): number | undefined {
  if (!q || typeof q.value !== "number" || !Number.isFinite(q.value)) {
    return undefined;
  }
  const unit = q.unitCode ?? "";
  if (unit.includes("degF")) return Math.round(q.value);
  return Math.round((q.value * 9) / 5 + 32);
}

export function periodTempF(
  temp: number | undefined,
  unit: string | undefined,
): number {
  if (typeof temp !== "number" || !Number.isFinite(temp)) return 0;
  if (unit?.toUpperCase() === "C") return Math.round((temp * 9) / 5 + 32);
  return Math.round(temp);
}

export function toMph(
  q: NwsQuantitativeValue | null | undefined,
): number | undefined {
  if (!q || typeof q.value !== "number" || !Number.isFinite(q.value)) {
    return undefined;
  }
  const unit = q.unitCode ?? "";
  if (unit.includes("m_s-1")) return Math.round(q.value * 2.23694);
  if (unit.includes("kn") || unit.includes("kt")) {
    return Math.round(q.value * 1.15078);
  }
  if (unit.includes("mi_h-1")) return Math.round(q.value);
  // Default NWS observation unit is wmoUnit:km_h-1
  return Math.round(q.value * 0.621371);
}

export function degreesToCompass(
  q: NwsQuantitativeValue | null | undefined,
): string | undefined {
  if (!q || typeof q.value !== "number" || !Number.isFinite(q.value)) {
    return undefined;
  }
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round((((q.value % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

export function toInHg(
  q: NwsQuantitativeValue | null | undefined,
): number | undefined {
  if (!q || typeof q.value !== "number" || !Number.isFinite(q.value)) {
    return undefined;
  }
  // Pa -> inHg rounded to 2 decimals
  return Math.round((q.value / 3386.389) * 100) / 100;
}

export function toMiles(
  q: NwsQuantitativeValue | null | undefined,
): number | undefined {
  if (!q || typeof q.value !== "number" || !Number.isFinite(q.value)) {
    return undefined;
  }
  return Math.round((q.value / 1609.344) * 10) / 10;
}

function toPercent(
  q: NwsQuantitativeValue | null | undefined,
): number | undefined {
  if (!q || typeof q.value !== "number" || !Number.isFinite(q.value)) {
    return undefined;
  }
  return Math.max(0, Math.min(100, Math.round(q.value)));
}

function parseWindSpeedMphFromText(text: string | undefined): number | undefined {
  if (!text) return undefined;
  const nums = text.match(/\d+/g)?.map(Number);
  if (!nums || nums.length === 0) return undefined;
  return nums[nums.length - 1];
}

// --- Icon classification ---

/**
 * Maps an NWS icon URL and/or condition text to a small semantic icon set so
 * both Web and Android TV draw crisp vector icons without fetching NWS PNGs.
 */
export function classifyWeatherIcon(
  iconUrl: string | null | undefined,
  condition: string | null | undefined,
  isDaytime: boolean,
): WeatherIcon {
  const text = (condition ?? "").toLowerCase();
  const code = extractNwsIconCode(iconUrl);

  if (
    code.includes("tsra") ||
    code.includes("hurricane") ||
    code.includes("tornado") ||
    /thunder|t-storm|lightning|storm/.test(text)
  ) {
    return "thunderstorm";
  }
  if (
    code.includes("fzra") ||
    code.includes("sleet") ||
    code.includes("rain_sleet") ||
    code.includes("rain_snow") ||
    code.includes("snow_sleet") ||
    /sleet|freezing rain|wintry mix|ice pellets|rain and snow/.test(text)
  ) {
    return "sleet";
  }
  if (
    code.includes("snow") ||
    code.includes("blizzard") ||
    /snow|flurries|blizzard/.test(text)
  ) {
    return "snow";
  }
  if (
    code.includes("rain_showers") ||
    code.includes("shra") ||
    /showers|drizzle/.test(text)
  ) {
    return "showers";
  }
  if (code.includes("rain") || /\brain\b/.test(text)) {
    return "rain";
  }
  if (
    code.includes("fog") ||
    code.includes("haze") ||
    code.includes("smoke") ||
    code.includes("dust") ||
    /fog|mist|haze|smoke/.test(text)
  ) {
    return "fog";
  }
  if (
    code.includes("bkn") ||
    code.includes("sct") ||
    code.includes("few") ||
    /partly|mostly sunny|mostly clear|scattered|few clouds/.test(text)
  ) {
    return isDaytime ? "partly-cloudy-day" : "partly-cloudy-night";
  }
  if (code.includes("ovc") || /overcast|mostly cloudy|\bcloudy\b/.test(text)) {
    return "cloudy";
  }
  if (code.includes("wind") || /windy|breezy|blustery/.test(text)) {
    return "wind";
  }
  if (code.includes("skc") || /sunny|clear|fair/.test(text)) {
    return isDaytime ? "clear-day" : "clear-night";
  }
  return isDaytime ? "partly-cloudy-day" : "partly-cloudy-night";
}

function extractNwsIconCode(iconUrl: string | null | undefined): string {
  if (!iconUrl) return "";
  try {
    const pathname = new URL(iconUrl).pathname;
    // e.g. /icons/land/day/tsra_hi,40/sct -> tsra_hi,40/sct
    const match = pathname.match(/\/icons\/land\/(?:day|night)\/(.+)$/i);
    return (match?.[1] ?? "").toLowerCase();
  } catch {
    return "";
  }
}

// --- Section parsers ---

export function parseHourlyPeriods(
  periods: NwsForecastPeriod[] | undefined,
  limit = 24,
): HourlyForecast[] {
  if (!Array.isArray(periods)) return [];
  const result: HourlyForecast[] = [];
  for (const p of periods) {
    if (!p.startTime || typeof p.temperature !== "number") continue;
    const isDaytime = p.isDaytime ?? true;
    const condition = p.shortForecast?.trim() || "—";
    result.push({
      startTime: p.startTime,
      tempF: periodTempF(p.temperature, p.temperatureUnit),
      condition,
      icon: classifyWeatherIcon(p.icon, condition, isDaytime),
      isDaytime,
      precipChance: toPercent(p.probabilityOfPrecipitation),
      windSpeed: p.windSpeed?.trim() ?? "",
      windDirection: p.windDirection?.trim() ?? "",
      humidityPercent: toPercent(p.relativeHumidity),
    });
    if (result.length >= limit) break;
  }
  return result;
}

/**
 * Groups NWS's 12-hour day/night periods into up to 7 calendar days.
 * Handles both daytime starts (Today + Tonight -> day 1) and evening starts
 * (Tonight alone -> day 1, then tomorrow's day + night -> day 2).
 */
export function parseDailyPeriods(
  periods: NwsForecastPeriod[] | undefined,
  limit = 7,
): DailyForecast[] {
  if (!Array.isArray(periods)) return [];
  const days: DailyForecast[] = [];

  for (const p of periods) {
    if (!p.startTime || typeof p.temperature !== "number") continue;
    const date = p.startTime.slice(0, 10);
    const isDaytime = p.isDaytime ?? true;
    const condition = p.shortForecast?.trim() || "—";
    const half: ForecastHalfDay = {
      name: p.name?.trim() || (isDaytime ? "Day" : "Night"),
      tempF: periodTempF(p.temperature, p.temperatureUnit),
      condition,
      icon: classifyWeatherIcon(p.icon, condition, isDaytime),
      isDaytime,
      precipChance: toPercent(p.probabilityOfPrecipitation),
      windSpeed: p.windSpeed?.trim() ?? "",
      windDirection: p.windDirection?.trim() ?? "",
      detailedForecast: p.detailedForecast?.trim() || condition,
    };

    const prev = days[days.length - 1];
    if (!isDaytime && prev && prev.day && !prev.night) {
      prev.night = half;
      prev.lowF = half.tempF;
      prev.precipChance = maxDefined(prev.precipChance, half.precipChance);
      continue;
    }

    if (days.length >= limit) break;

    const windSummary = [half.windSpeed, half.windDirection]
      .filter(Boolean)
      .join(" ") || undefined;

    days.push({
      id: date,
      name: simplifyDayName(half.name, days.length === 0, isDaytime),
      date,
      highF: isDaytime ? half.tempF : undefined,
      lowF: isDaytime ? undefined : half.tempF,
      condition: half.condition,
      icon: half.icon,
      precipChance: half.precipChance,
      windSummary,
      day: isDaytime ? half : undefined,
      night: isDaytime ? undefined : half,
    });
  }

  return days;
}

function simplifyDayName(
  raw: string,
  isFirst: boolean,
  isDaytime: boolean,
): string {
  if (isFirst) {
    if (!isDaytime) return "Tonight";
    if (/^(today|this afternoon|this morning|rest of today)$/i.test(raw)) {
      return "Today";
    }
  }
  return raw;
}

function maxDefined(a?: number, b?: number): number | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return Math.max(a, b);
}

export function parseAlerts(response: NwsAlertsResponse | null): WeatherAlert[] {
  const features = response?.features;
  if (!Array.isArray(features)) return [];
  const alerts: WeatherAlert[] = [];
  const seen = new Set<string>();

  for (const f of features) {
    const props = f.properties;
    const event = props?.event?.trim();
    if (!event) continue;
    const id = props?.id?.trim() || f.id?.trim() || `${event}-${alerts.length}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const severityRaw = (props?.severity ?? "").toLowerCase();
    const severity: AlertSeverity =
      severityRaw === "extreme" ||
      severityRaw === "severe" ||
      severityRaw === "moderate" ||
      severityRaw === "minor"
        ? severityRaw
        : "unknown";

    alerts.push({
      id,
      event,
      severity,
      headline: props?.headline?.trim() || event,
      description: props?.description?.trim() || "",
      instruction: props?.instruction?.trim() || undefined,
      onset: props?.onset || undefined,
      expires: props?.expires || undefined,
    });
  }

  // Most severe alerts first
  const rank: Record<AlertSeverity, number> = {
    extreme: 0,
    severe: 1,
    moderate: 2,
    minor: 3,
    unknown: 4,
  };
  alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
  return alerts;
}

export function buildWeatherForecast(input: {
  location: WeatherLocation;
  observation: NwsObservationResponse | null;
  forecast: NwsForecastResponse;
  hourly: NwsForecastResponse;
  alerts: NwsAlertsResponse | null;
  now: Date;
}): WeatherForecast {
  const daily = parseDailyPeriods(input.forecast.properties?.periods, 7);
  const hourly = parseHourlyPeriods(input.hourly.properties?.periods, 24);
  const alerts = parseAlerts(input.alerts);

  const obs = input.observation?.properties;
  const firstHour = hourly[0];
  const today = daily[0];

  const obsTempF = toFahrenheit(obs?.temperature);
  const tempF =
    obsTempF ?? firstHour?.tempF ?? today?.highF ?? today?.lowF ?? 0;

  const isDaytime =
    firstHour?.isDaytime ??
    (obs?.icon ? !obs.icon.includes("/night/") : true);

  const condition =
    obs?.textDescription?.trim() ||
    firstHour?.condition ||
    today?.condition ||
    "—";

  const icon = classifyWeatherIcon(
    obs?.icon || undefined,
    condition,
    isDaytime,
  );

  const feelsLikeF =
    toFahrenheit(obs?.windChill) ?? toFahrenheit(obs?.heatIndex);
  const windSpeedMph =
    toMph(obs?.windSpeed) ?? parseWindSpeedMphFromText(firstHour?.windSpeed);
  const windDirection =
    degreesToCompass(obs?.windDirection) || firstHour?.windDirection || undefined;
  const windGustMph = toMph(obs?.windGust);
  const humidityPercent =
    toPercent(obs?.relativeHumidity) ?? firstHour?.humidityPercent;
  const dewpointF = toFahrenheit(obs?.dewpoint);
  const pressureInHg = toInHg(obs?.barometricPressure);
  const visibilityMiles = toMiles(obs?.visibility);

  const current: CurrentWeather = {
    tempF,
    feelsLikeF: feelsLikeF !== tempF ? feelsLikeF : undefined,
    condition,
    icon,
    isDaytime,
    highF: today?.highF,
    lowF: today?.lowF,
    precipChance: firstHour?.precipChance ?? today?.precipChance,
    humidityPercent,
    windSpeedMph,
    windDirection,
    windGustMph,
    dewpointF,
    pressureInHg,
    visibilityMiles,
    observedAt: obs?.timestamp || firstHour?.startTime,
  };

  return {
    location: input.location,
    updatedAt: input.now.toISOString(),
    current,
    alerts,
    hourly,
    daily,
  };
}
