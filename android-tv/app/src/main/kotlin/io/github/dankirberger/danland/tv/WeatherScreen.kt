package io.github.dankirberger.danland.tv

import android.text.format.DateFormat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.focusRestorer
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.tv.material3.Button
import androidx.tv.material3.ButtonDefaults
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text
import java.time.LocalTime
import java.time.ZoneId
import kotlin.time.Duration.Companion.minutes
import kotlinx.coroutines.delay
import okhttp3.HttpUrl

private val EDGE = 48.dp
private val GAP = 14.dp
private val SkyBlue = Color(0xFF38BDF8)
private val WarmAmber = Color(0xFFFBBF24)

private data class WeatherUiState(
    val forecast: WeatherForecast? = null,
    val error: String? = null,
)

@Composable
fun WeatherScreen(server: HttpUrl, onBack: () -> Unit) {
    var reloadNonce by remember { mutableIntStateOf(0) }
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val state by produceState(WeatherUiState(), server, reloadNonce) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                value = try {
                    WeatherUiState(forecast = fetchWeather(server))
                } catch (e: FeedException) {
                    value.copy(error = e.message)
                }
                delay(5.minutes)
            }
        }
    }

    val backFocus = remember { FocusRequester() }
    val loaded = state.forecast != null

    // Keep the LazyColumn at the top on entry so Active Alerts + Current Hero +
    // Hourly are all visible immediately; DPAD_DOWN moves into Hourly, then 7-Day.
    LaunchedEffect(loaded, state.error != null) {
        withFrameNanos {}
        runCatching { backFocus.requestFocus() }
    }

    val forecast = state.forecast
    val is24Hour = DateFormat.is24HourFormat(LocalContext.current)
    val zone = resolveZone(forecast?.location?.timeZone)
    var selectedDayIndex by remember { mutableIntStateOf(0) }
    val days = forecast?.daily.orEmpty()
    if (selectedDayIndex >= days.size && days.isNotEmpty()) {
        selectedDayIndex = 0
    }

    Column {
        WeatherHeader(
            forecast = forecast,
            is24Hour = is24Hour,
            zone = zone,
            backFocus = backFocus,
            onBack = onBack,
        )

        if (forecast == null) {
            Column(
                Modifier.padding(horizontal = EDGE, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                val error = state.error
                if (error == null) {
                    Text("Loading weather forecast…", color = Palette.muted, style = MaterialTheme.typography.bodyLarge)
                } else {
                    Text(error, color = Palette.tone("warning"), style = MaterialTheme.typography.bodyLarge)
                    Button(
                        onClick = { reloadNonce++ },
                        colors = ButtonDefaults.colors(containerColor = Palette.card, contentColor = Palette.text),
                    ) { Text("Try again") }
                }
            }
            return
        }

        LazyColumn(
            Modifier.focusGroup(),
            contentPadding = PaddingValues(top = 4.dp, bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            if (forecast.alerts.isNotEmpty()) {
                item(key = "alerts") {
                    AlertRow(forecast.alerts, zone, is24Hour)
                }
            }

            item(key = "current") {
                CurrentConditionsHero(forecast.current)
            }

            if (forecast.hourly.isNotEmpty()) {
                item(key = "hourly") {
                    HourlyRow(
                        hourly = forecast.hourly,
                        zone = zone,
                        is24Hour = is24Hour,
                    )
                }
            }

            if (days.isNotEmpty()) {
                item(key = "daily") {
                    DailyRow(
                        days = days,
                        selectedIndex = selectedDayIndex,
                        onHighlight = { selectedDayIndex = it },
                    )
                }
                item(key = "day-detail") {
                    SelectedDayDetail(days[selectedDayIndex])
                }
            }
        }
    }
}

@Composable
private fun WeatherHeader(
    forecast: WeatherForecast?,
    is24Hour: Boolean,
    zone: ZoneId,
    backFocus: FocusRequester,
    onBack: () -> Unit,
) {
    val format = timeFormat(is24Hour)
    val now by produceState(LocalTime.now()) {
        while (true) {
            delay(60_000L - System.currentTimeMillis() % 60_000L)
            value = LocalTime.now()
        }
    }

    Row(
        Modifier.fillMaxWidth().padding(start = EDGE, end = EDGE, top = 22.dp, bottom = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Button(
            onClick = onBack,
            modifier = Modifier.focusRequester(backFocus),
            colors = ButtonDefaults.colors(
                containerColor = Palette.card,
                contentColor = Palette.text,
                focusedContainerColor = Palette.accent,
                focusedContentColor = Palette.background,
            ),
        ) {
            Text("← Dashboard")
        }

        Column(Modifier.weight(1f)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Weather", color = Palette.accent, style = MaterialTheme.typography.titleLarge)
                forecast?.location?.name?.let { place ->
                    Text(
                        place,
                        color = Palette.text,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.titleMedium,
                    )
                }
            }
            val meta = listOfNotNull(
                forecast?.location?.stationId?.let { "Station $it" },
                forecast?.location?.office?.let { "NWS $it" },
                forecast?.current?.observedAt?.let {
                    val t = formatWeatherClock(it, zone, is24Hour)
                    if (t.isNotEmpty()) "Observed $t" else null
                },
            ).joinToString(" · ")
            if (meta.isNotEmpty()) {
                Text(meta, color = Palette.muted, style = MaterialTheme.typography.bodySmall)
            }
        }

        Text(format.format(now), color = Palette.muted, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun AlertRow(alerts: List<WeatherAlert>, zone: ZoneId, is24Hour: Boolean) {
    val top = alerts.first()
    val severe = top.severity == "extreme" || top.severity == "severe"
    val toneColor = if (severe) Palette.tone("bad") else Palette.tone("warning")
    val shape = RoundedCornerShape(10.dp)

    Column(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = EDGE)
            .clip(shape)
            .background(toneColor.copy(alpha = 0.14f))
            .border(1.dp, toneColor.copy(alpha = 0.45f), shape)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                top.event.uppercase(),
                color = Palette.background,
                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(toneColor)
                    .padding(horizontal = 7.dp, vertical = 2.dp),
            )
            Text(
                top.headline,
                color = Palette.text,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
                modifier = Modifier.weight(1f),
            )
            if (alerts.size > 1) {
                Text("+${alerts.size - 1} more", color = toneColor, style = MaterialTheme.typography.bodySmall)
            }
            top.expires?.let {
                val until = formatWeatherClock(it, zone, is24Hour)
                if (until.isNotEmpty()) {
                    Text("Until $until", color = toneColor, style = MaterialTheme.typography.bodySmall)
                }
            }
        }
        if (top.description.isNotBlank()) {
            Text(
                top.description.replace('\n', ' '),
                color = Palette.text.copy(alpha = 0.85f),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

@Composable
private fun CurrentConditionsHero(current: CurrentWeather) {
    val shape = RoundedCornerShape(14.dp)
    val highLowFeels = listOfNotNull(
        current.highF?.let { "High $it°" },
        current.lowF?.let { "Low $it°" },
        current.feelsLikeF?.let { "Feels like $it°" },
    ).joinToString(" · ")

    val wind = current.windSpeedMph?.let { speed ->
        val base = listOfNotNull(
            "$speed mph",
            current.windDirection?.takeIf { it.isNotBlank() },
        ).joinToString(" ")
        val gust = current.windGustMph?.takeIf { it > speed }
        if (gust != null) "$base · G$gust" else base
    } ?: "—"

    Row(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = EDGE)
            .clip(shape)
            .background(Palette.card)
            .border(1.dp, Palette.border, shape)
            .padding(horizontal = 22.dp, vertical = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(24.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            Modifier.weight(1.1f),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            WeatherGlyph(current.icon, Modifier.size(60.dp))
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.Bottom,
                ) {
                    Text(
                        "${current.tempF}°",
                        color = Palette.text,
                        fontSize = 44.sp,
                        lineHeight = 46.sp,
                        fontWeight = FontWeight.Bold,
                    )
                    Text(
                        current.condition,
                        color = Palette.text.copy(alpha = 0.9f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = MaterialTheme.typography.titleMedium,
                        modifier = Modifier.padding(bottom = 6.dp),
                    )
                }
                if (highLowFeels.isNotEmpty()) {
                    Text(highLowFeels, color = Palette.muted, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }

        Column(
            Modifier.weight(1.05f),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                MetricCell("Wind", wind, Modifier.weight(1.35f))
                MetricCell(
                    "Humidity",
                    current.humidityPercent?.let { "$it%" } ?: "—",
                    Modifier.weight(0.9f),
                )
                MetricCell(
                    "Precip",
                    current.precipChance?.let { "$it%" } ?: "—",
                    Modifier.weight(0.85f),
                )
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                MetricCell(
                    "Dewpoint",
                    current.dewpointF?.let { "$it°F" } ?: "—",
                    Modifier.weight(1.35f),
                )
                MetricCell(
                    "Pressure",
                    current.pressureInHg?.let { "%.2f inHg".format(it) } ?: "—",
                    Modifier.weight(0.9f),
                )
                MetricCell(
                    "Visibility",
                    current.visibilityMiles?.let { "%.0f mi".format(it) } ?: "—",
                    Modifier.weight(0.85f),
                )
            }
        }
    }
}

@Composable
private fun MetricCell(label: String, value: String, modifier: Modifier) {
    Column(modifier) {
        Text(label, color = Palette.muted, style = MaterialTheme.typography.bodySmall)
        Text(
            value,
            color = Palette.text,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
        )
    }
}

@Composable
private fun HourlyRow(
    hourly: List<HourlyForecast>,
    zone: ZoneId,
    is24Hour: Boolean,
) {
    val firstFocus = remember { FocusRequester() }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = EDGE),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Bottom,
        ) {
            Text("Hourly", style = MaterialTheme.typography.titleMedium)
            Text("Next ${hourly.size} hours", color = Palette.muted, style = MaterialTheme.typography.bodySmall)
        }
        LazyRow(
            Modifier.focusRestorer(firstFocus),
            contentPadding = PaddingValues(horizontal = EDGE, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            itemsIndexed(hourly, key = { _, h -> h.startTime }) { index, hour ->
                val mod = if (index == 0) Modifier.focusRequester(firstFocus) else Modifier
                HourlyTile(
                    hour = hour,
                    label = if (index == 0) "Now" else formatWeatherHour(hour.startTime, zone, is24Hour),
                    modifier = mod,
                )
            }
        }
    }
}

@Composable
private fun HourlyTile(hour: HourlyForecast, label: String, modifier: Modifier) {
    var focused by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(if (focused) 1.05f else 1f, label = "hourFocus")
    val shape = RoundedCornerShape(12.dp)

    Column(
        modifier
            .width(96.dp)
            .height(110.dp)
            .scale(scale)
            .onFocusChanged { focused = it.isFocused }
            .focusable()
            .semantics(mergeDescendants = true) {}
            .clip(shape)
            .background(Palette.card)
            .border(if (focused) 2.dp else 1.dp, if (focused) Palette.accent else Palette.border, shape)
            .padding(horizontal = 8.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, color = if (focused) Palette.accent else Palette.muted, style = MaterialTheme.typography.bodySmall)
        WeatherGlyph(hour.icon, Modifier.size(28.dp))
        Text(
            "${hour.tempF}°",
            color = Palette.text,
            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
        )
        val precip = hour.precipChance ?: 0
        if (precip > 0) {
            Text("$precip%", color = SkyBlue, style = MaterialTheme.typography.bodySmall)
        } else {
            Text(
                hour.windSpeed.ifBlank { "—" },
                color = Palette.muted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.bodySmall,
            )
        }
    }
}

@Composable
private fun DailyRow(
    days: List<DailyForecast>,
    selectedIndex: Int,
    onHighlight: (Int) -> Unit,
) {
    val rowFirst = remember { FocusRequester() }
    val allTemps = days.flatMap { listOfNotNull(it.highF, it.lowF) }
    val weekMin = allTemps.minOrNull() ?: 0
    val weekMax = allTemps.maxOrNull() ?: 100

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = EDGE),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Bottom,
        ) {
            Text("7-Day Forecast", style = MaterialTheme.typography.titleMedium)
            Text("Highlight a day for NWS details", color = Palette.muted, style = MaterialTheme.typography.bodySmall)
        }
        LazyRow(
            Modifier.focusRestorer(rowFirst),
            contentPadding = PaddingValues(horizontal = EDGE, vertical = 4.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            itemsIndexed(days, key = { _, d -> d.id }) { index, day ->
                val mod = if (index == 0) Modifier.focusRequester(rowFirst) else Modifier
                DailyTile(
                    day = day,
                    selected = index == selectedIndex,
                    weekMin = weekMin,
                    weekMax = weekMax,
                    onFocused = { onHighlight(index) },
                    modifier = mod,
                )
            }
        }
    }
}

@Composable
private fun DailyTile(
    day: DailyForecast,
    selected: Boolean,
    weekMin: Int,
    weekMax: Int,
    onFocused: () -> Unit,
    modifier: Modifier,
) {
    var focused by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(if (focused) 1.04f else 1f, label = "dayFocus")
    val shape = RoundedCornerShape(12.dp)
    val borderColor = when {
        focused -> Palette.accent
        selected -> Palette.accent.copy(alpha = 0.45f)
        else -> Palette.border
    }

    val span = (weekMax - weekMin).coerceAtLeast(1).toFloat()
    val low = day.lowF ?: day.highF ?: weekMin
    val high = day.highF ?: day.lowF ?: weekMax
    val startFrac = ((low - weekMin) / span).coerceIn(0f, 0.85f)
    val widthFrac = ((high - low) / span).coerceIn(0.15f, 1f - startFrac)

    Column(
        modifier
            .width(122.dp)
            .height(126.dp)
            .scale(scale)
            .onFocusChanged {
                focused = it.isFocused
                if (it.isFocused) onFocused()
            }
            .focusable()
            .semantics(mergeDescendants = true) {}
            .clip(shape)
            .background(Palette.card)
            .border(if (focused) 2.dp else 1.dp, borderColor, shape)
            .padding(horizontal = 10.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                day.name,
                color = if (focused || selected) Palette.text else Palette.text.copy(alpha = 0.85f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                style = MaterialTheme.typography.titleSmall,
            )
            Text(
                formatWeatherShortDate(day.date),
                color = Palette.muted,
                style = MaterialTheme.typography.bodySmall,
            )
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            WeatherGlyph(day.icon, Modifier.size(26.dp))
            val precip = day.precipChance ?: 0
            if (precip > 0) {
                Text("$precip%", color = SkyBlue, style = MaterialTheme.typography.bodySmall)
            }
        }

        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(
                    day.lowF?.let { "$it°" } ?: "—",
                    color = Palette.muted,
                    style = MaterialTheme.typography.bodySmall,
                )
                Text(
                    day.highF?.let { "$it°" } ?: "—",
                    color = Palette.text,
                    style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                )
            }
            Box(Modifier.fillMaxWidth().height(4.dp).clip(CircleShape).background(Palette.track)) {
                Row(Modifier.fillMaxWidth().fillMaxHeight()) {
                    if (startFrac > 0f) Spacer(Modifier.weight(startFrac))
                    Box(
                        Modifier
                            .weight(widthFrac)
                            .fillMaxHeight()
                            .clip(CircleShape)
                            .background(Brush.horizontalGradient(listOf(SkyBlue, WarmAmber))),
                    )
                    val endFrac = (1f - startFrac - widthFrac).coerceAtLeast(0f)
                    if (endFrac > 0f) Spacer(Modifier.weight(endFrac))
                }
            }
        }
    }
}

@Composable
private fun SelectedDayDetail(day: DailyForecast) {
    val shape = RoundedCornerShape(12.dp)
    Column(
        Modifier
            .fillMaxWidth()
            .padding(horizontal = EDGE)
            .clip(shape)
            .background(Palette.card)
            .border(1.dp, Palette.border, shape)
            .padding(horizontal = 18.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(width = 4.dp, height = 18.dp).clip(CircleShape).background(Palette.accent))
                Text(
                    "${day.name} · ${formatWeatherShortDate(day.date)}",
                    color = Palette.text,
                    style = MaterialTheme.typography.titleSmall,
                )
                Text(day.condition, color = Palette.muted, style = MaterialTheme.typography.bodyMedium)
            }
            day.windSummary?.let {
                Text("Wind $it", color = Palette.muted, style = MaterialTheme.typography.bodySmall)
            }
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            day.day?.let { half ->
                HalfDayBlock(half, accent = WarmAmber, label = "${half.name} · High ${half.tempF}°", Modifier.weight(1f))
            }
            day.night?.let { half ->
                HalfDayBlock(half, accent = SkyBlue, label = "${half.name} · Low ${half.tempF}°", Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun HalfDayBlock(
    half: ForecastHalfDay,
    accent: Color,
    label: String,
    modifier: Modifier,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(label, color = accent, style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold))
            val meta = listOfNotNull(
                listOf(half.windSpeed, half.windDirection).filter { it.isNotBlank() }.joinToString(" ").ifBlank { null },
                half.precipChance?.takeIf { it > 0 }?.let { "$it% precip" },
            ).joinToString(" · ")
            if (meta.isNotEmpty()) {
                Text(meta, color = Palette.muted, style = MaterialTheme.typography.bodySmall)
            }
        }
        Text(
            half.detailedForecast,
            color = Palette.text.copy(alpha = 0.88f),
            maxLines = 4,
            overflow = TextOverflow.Ellipsis,
            style = MaterialTheme.typography.bodySmall,
        )
    }
}
