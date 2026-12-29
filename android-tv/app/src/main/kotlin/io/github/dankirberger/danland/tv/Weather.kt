package io.github.dankirberger.danland.tv

import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

// Mirrors src/lib/integrations/weather/types.ts returned by GET /api/v1/weather.

@Serializable
data class WeatherForecast(
    val location: WeatherLocation,
    val updatedAt: String = "",
    val current: CurrentWeather,
    val alerts: List<WeatherAlert> = emptyList(),
    val hourly: List<HourlyForecast> = emptyList(),
    val daily: List<DailyForecast> = emptyList(),
)

@Serializable
data class WeatherLocation(
    val name: String,
    val city: String? = null,
    val state: String? = null,
    val timeZone: String? = null,
    val stationId: String? = null,
    val stationName: String? = null,
    val office: String? = null,
)

@Serializable
data class CurrentWeather(
    val tempF: Int,
    val feelsLikeF: Int? = null,
    val condition: String,
    val icon: String = "partly-cloudy-day",
    val isDaytime: Boolean = true,
    val highF: Int? = null,
    val lowF: Int? = null,
    val precipChance: Int? = null,
    val humidityPercent: Int? = null,
    val windSpeedMph: Int? = null,
    val windDirection: String? = null,
    val windGustMph: Int? = null,
    val dewpointF: Int? = null,
    val pressureInHg: Double? = null,
    val visibilityMiles: Double? = null,
    val observedAt: String? = null,
)

@Serializable
data class WeatherAlert(
    val id: String,
    val event: String,
    val severity: String = "unknown",
    val headline: String,
    val description: String = "",
    val instruction: String? = null,
    val onset: String? = null,
    val expires: String? = null,
)

@Serializable
data class HourlyForecast(
    val startTime: String,
    val tempF: Int,
    val condition: String,
    val icon: String = "partly-cloudy-day",
    val isDaytime: Boolean = true,
    val precipChance: Int? = null,
    val windSpeed: String = "",
    val windDirection: String = "",
    val humidityPercent: Int? = null,
)

@Serializable
data class ForecastHalfDay(
    val name: String,
    val tempF: Int,
    val condition: String,
    val icon: String = "partly-cloudy-day",
    val isDaytime: Boolean = true,
    val precipChance: Int? = null,
    val windSpeed: String = "",
    val windDirection: String = "",
    val detailedForecast: String = "",
)

@Serializable
data class DailyForecast(
    val id: String,
    val name: String,
    val date: String,
    val highF: Int? = null,
    val lowF: Int? = null,
    val condition: String,
    val icon: String = "partly-cloudy-day",
    val precipChance: Int? = null,
    val windSummary: String? = null,
    val day: ForecastHalfDay? = null,
    val night: ForecastHalfDay? = null,
)

private val weatherJson = Json { ignoreUnknownKeys = true }

fun parseWeather(body: String): WeatherForecast = weatherJson.decodeFromString(body)

fun resolveZone(timeZone: String?, fallback: ZoneId = ZoneId.systemDefault()): ZoneId =
    try {
        if (timeZone.isNullOrBlank()) fallback else ZoneId.of(timeZone)
    } catch (_: DateTimeException) {
        fallback
    }

/** Formats an NWS hourly ISO timestamp as "2 PM" or "14:00" in the forecast's time zone. */
fun formatWeatherHour(iso: String, zone: ZoneId, is24Hour: Boolean): String {
    val zoned = try {
        OffsetDateTime.parse(iso).atZoneSameInstant(zone)
    } catch (_: DateTimeException) {
        try {
            Instant.parse(iso).atZone(zone)
        } catch (_: DateTimeException) {
            return iso
        }
    }
    val pattern = if (is24Hour) "HH:mm" else "h a"
    return DateTimeFormatter.ofPattern(pattern).format(zoned)
}

/** Formats an ISO instant/offset timestamp as "5:53 PM" or "17:53". */
fun formatWeatherClock(iso: String, zone: ZoneId, is24Hour: Boolean): String {
    val zoned = try {
        OffsetDateTime.parse(iso).atZoneSameInstant(zone)
    } catch (_: DateTimeException) {
        try {
            Instant.parse(iso).atZone(zone)
        } catch (_: DateTimeException) {
            return ""
        }
    }
    return timeFormat(is24Hour).format(zoned)
}

/** Formats "2026-12-25" as "Dec 25". */
fun formatWeatherShortDate(ymd: String): String =
    try {
        DateTimeFormatter.ofPattern("MMM d").format(LocalDate.parse(ymd))
    } catch (_: DateTimeException) {
        ymd
    }
