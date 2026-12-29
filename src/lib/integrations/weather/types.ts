// Shared weather forecast contract returned by the NWS integration and
// GET /api/v1/weather. Safe to import from both Server and Client Components.

export type WeatherIcon =
  | "clear-day"
  | "clear-night"
  | "partly-cloudy-day"
  | "partly-cloudy-night"
  | "cloudy"
  | "fog"
  | "rain"
  | "showers"
  | "thunderstorm"
  | "snow"
  | "sleet"
  | "wind";

export interface WeatherLocation {
  /** Display label: custom label if configured, else "City, ST" from NWS */
  name: string;
  city?: string;
  state?: string;
  timeZone?: string;
  stationId?: string;
  stationName?: string;
  office?: string;
}

export interface CurrentWeather {
  tempF: number;
  feelsLikeF?: number;
  condition: string;
  icon: WeatherIcon;
  isDaytime: boolean;
  highF?: number;
  lowF?: number;
  precipChance?: number;
  humidityPercent?: number;
  windSpeedMph?: number;
  windDirection?: string;
  windGustMph?: number;
  dewpointF?: number;
  pressureInHg?: number;
  visibilityMiles?: number;
  /** ISO timestamp of the latest station observation (or forecast period) */
  observedAt?: string;
}

export type AlertSeverity = "extreme" | "severe" | "moderate" | "minor" | "unknown";

export interface WeatherAlert {
  id: string;
  event: string;
  severity: AlertSeverity;
  headline: string;
  description: string;
  instruction?: string;
  onset?: string;
  expires?: string;
}

export interface HourlyForecast {
  /** ISO timestamp with local offset from NWS */
  startTime: string;
  tempF: number;
  condition: string;
  icon: WeatherIcon;
  isDaytime: boolean;
  precipChance?: number;
  windSpeed: string;
  windDirection: string;
  humidityPercent?: number;
}

export interface ForecastHalfDay {
  name: string;
  tempF: number;
  condition: string;
  icon: WeatherIcon;
  isDaytime: boolean;
  precipChance?: number;
  windSpeed: string;
  windDirection: string;
  detailedForecast: string;
}

export interface DailyForecast {
  /** Stable key, e.g. "2026-12-28" */
  id: string;
  /** Short display name, e.g. "Today", "Tonight", "Tuesday" */
  name: string;
  /** Plain calendar date "YYYY-MM-DD" in the forecast's local timezone */
  date: string;
  highF?: number;
  lowF?: number;
  condition: string;
  icon: WeatherIcon;
  precipChance?: number;
  windSummary?: string;
  day?: ForecastHalfDay;
  night?: ForecastHalfDay;
}

export interface WeatherForecast {
  location: WeatherLocation;
  /** ISO instant when dan-land built this forecast */
  updatedAt: string;
  current: CurrentWeather;
  alerts: WeatherAlert[];
  hourly: HourlyForecast[];
  daily: DailyForecast[];
}
