package io.github.dankirberger.danland.tv

import java.time.DateTimeException
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

fun timeFormat(is24Hour: Boolean): DateTimeFormatter =
    DateTimeFormatter.ofPattern(if (is24Hour) "HH:mm" else "h:mm a")

/** "Today 8:00 PM", "Sun 8:00 PM" or "Jan 4". Dates without a time stay on their day. */
fun formatDate(value: String, now: LocalDateTime, zone: ZoneId, is24Hour: Boolean): String {
    val day: LocalDate
    val time: String
    try {
        if ('T' in value) {
            val local = Instant.parse(value).atZone(zone)
            day = local.toLocalDate()
            time = " " + timeFormat(is24Hour).format(local)
        } else {
            day = LocalDate.parse(value)
            time = ""
        }
    } catch (_: DateTimeException) {
        return value
    }
    val name = when (ChronoUnit.DAYS.between(now.toLocalDate(), day)) {
        0L -> "Today"
        1L -> "Tomorrow"
        in 2L..6L -> DateTimeFormatter.ofPattern("EEE").format(day)
        else -> DateTimeFormatter.ofPattern("MMM d").format(day)
    }
    return name + time
}
