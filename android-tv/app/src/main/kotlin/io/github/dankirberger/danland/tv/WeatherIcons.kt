package io.github.dankirberger.danland.tv

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private val SunColor = Color(0xFFFBBF24)
private val MoonColor = Color(0xFFCBD5E1)
private val CloudColor = Color(0xFFD4D4D8)
private val DarkCloudColor = Color(0xFF94A3B8)
private val RainColor = Color(0xFF38BDF8)
private val SnowColor = Color(0xFFBAE6FD)
private val FogColor = Color(0xFF71717A)

/** Crisp vector weather icons drawn on Canvas so they look sharp on any TV. */
@Composable
fun WeatherGlyph(icon: String, modifier: Modifier = Modifier) {
    Canvas(modifier = modifier) {
        when (icon) {
            "clear-day" -> drawSun(center, size.minDimension * 0.22f, rays = true)
            "clear-night" -> drawMoon(center, size.minDimension * 0.34f)
            "partly-cloudy-day" -> {
                drawSun(
                    Offset(size.width * 0.38f, size.height * 0.36f),
                    size.minDimension * 0.16f,
                    rays = true,
                )
                drawCloud(CloudColor, yOffset = size.height * 0.14f, scale = 0.85f)
            }
            "partly-cloudy-night" -> {
                drawMoon(
                    Offset(size.width * 0.36f, size.height * 0.34f),
                    size.minDimension * 0.22f,
                )
                drawCloud(DarkCloudColor, yOffset = size.height * 0.14f, scale = 0.85f)
            }
            "cloudy" -> drawCloud(CloudColor, yOffset = size.height * 0.04f, scale = 1f)
            "fog" -> {
                drawCloud(DarkCloudColor, yOffset = -size.height * 0.08f, scale = 0.88f)
                val stroke = size.minDimension * 0.08f
                drawLine(
                    FogColor,
                    Offset(size.width * 0.20f, size.height * 0.72f),
                    Offset(size.width * 0.80f, size.height * 0.72f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
                drawLine(
                    FogColor,
                    Offset(size.width * 0.28f, size.height * 0.86f),
                    Offset(size.width * 0.72f, size.height * 0.86f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
            }
            "rain", "showers" -> {
                drawCloud(DarkCloudColor, yOffset = -size.height * 0.10f, scale = 0.90f)
                val stroke = size.minDimension * 0.08f
                for (xFrac in listOf(0.34f, 0.52f, 0.70f)) {
                    drawLine(
                        RainColor,
                        Offset(size.width * xFrac, size.height * 0.70f),
                        Offset(size.width * (xFrac - 0.05f), size.height * 0.88f),
                        strokeWidth = stroke,
                        cap = StrokeCap.Round,
                    )
                }
            }
            "thunderstorm" -> {
                drawCloud(DarkCloudColor, yOffset = -size.height * 0.12f, scale = 0.90f)
                val bolt = Path().apply {
                    moveTo(size.width * 0.54f, size.height * 0.56f)
                    lineTo(size.width * 0.40f, size.height * 0.76f)
                    lineTo(size.width * 0.52f, size.height * 0.76f)
                    lineTo(size.width * 0.46f, size.height * 0.94f)
                    lineTo(size.width * 0.64f, size.height * 0.71f)
                    lineTo(size.width * 0.52f, size.height * 0.71f)
                    close()
                }
                drawPath(bolt, SunColor)
            }
            "snow" -> {
                drawCloud(CloudColor, yOffset = -size.height * 0.10f, scale = 0.90f)
                val r = size.minDimension * 0.06f
                drawCircle(SnowColor, r, Offset(size.width * 0.34f, size.height * 0.76f))
                drawCircle(SnowColor, r, Offset(size.width * 0.52f, size.height * 0.84f))
                drawCircle(SnowColor, r, Offset(size.width * 0.70f, size.height * 0.76f))
            }
            "sleet" -> {
                drawCloud(DarkCloudColor, yOffset = -size.height * 0.10f, scale = 0.90f)
                val stroke = size.minDimension * 0.08f
                drawLine(
                    RainColor,
                    Offset(size.width * 0.36f, size.height * 0.70f),
                    Offset(size.width * 0.31f, size.height * 0.87f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
                drawCircle(SnowColor, size.minDimension * 0.06f, Offset(size.width * 0.52f, size.height * 0.82f))
                drawLine(
                    RainColor,
                    Offset(size.width * 0.68f, size.height * 0.70f),
                    Offset(size.width * 0.63f, size.height * 0.87f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
            }
            "wind" -> {
                val stroke = size.minDimension * 0.08f
                drawLine(
                    DarkCloudColor,
                    Offset(size.width * 0.14f, size.height * 0.36f),
                    Offset(size.width * 0.72f, size.height * 0.36f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
                drawLine(
                    CloudColor,
                    Offset(size.width * 0.14f, size.height * 0.54f),
                    Offset(size.width * 0.86f, size.height * 0.54f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
                drawLine(
                    DarkCloudColor,
                    Offset(size.width * 0.22f, size.height * 0.72f),
                    Offset(size.width * 0.66f, size.height * 0.72f),
                    strokeWidth = stroke,
                    cap = StrokeCap.Round,
                )
            }
            else -> drawCloud(CloudColor, yOffset = size.height * 0.04f, scale = 0.95f)
        }
    }
}

private fun DrawScope.drawSun(center: Offset, radius: Float, rays: Boolean) {
    drawCircle(SunColor, radius = radius, center = center)
    if (!rays) return
    val inner = radius * 1.35f
    val outer = radius * 1.85f
    val stroke = radius * 0.32f
    for (i in 0 until 8) {
        val angle = (i * 45.0) * PI / 180.0
        val dx = cos(angle).toFloat()
        val dy = sin(angle).toFloat()
        drawLine(
            color = SunColor,
            start = Offset(center.x + dx * inner, center.y + dy * inner),
            end = Offset(center.x + dx * outer, center.y + dy * outer),
            strokeWidth = stroke,
            cap = StrokeCap.Round,
        )
    }
}

private fun DrawScope.drawMoon(center: Offset, radius: Float) {
    drawCircle(MoonColor, radius = radius, center = center)
    // Cutout circle in card background color creates a crisp crescent
    drawCircle(
        color = Palette.card,
        radius = radius * 0.82f,
        center = Offset(center.x + radius * 0.42f, center.y - radius * 0.26f),
    )
    drawCircle(
        color = SunColor.copy(alpha = 0.85f),
        radius = radius * 0.14f,
        center = Offset(center.x + radius * 0.85f, center.y - radius * 0.55f),
    )
}

private fun DrawScope.drawCloud(color: Color, yOffset: Float, scale: Float) {
    val w = size.width * scale
    val h = size.height * scale
    val ox = (size.width - w) / 2f
    val oy = (size.height - h) / 2f + yOffset

    val baseY = oy + h * 0.64f
    val leftR = h * 0.18f
    val midR = h * 0.24f
    val rightR = h * 0.17f

    drawCircle(color, leftR, Offset(ox + w * 0.30f, baseY - leftR * 0.45f))
    drawCircle(color, midR, Offset(ox + w * 0.50f, baseY - midR * 0.75f))
    drawCircle(color, rightR, Offset(ox + w * 0.70f, baseY - rightR * 0.40f))
    drawLine(
        color = color,
        start = Offset(ox + w * 0.28f, baseY),
        end = Offset(ox + w * 0.72f, baseY),
        strokeWidth = leftR * 1.45f,
        cap = StrokeCap.Round,
    )
    // Subtle top highlight contour for depth
    drawArc(
        color = Color.White.copy(alpha = 0.14f),
        startAngle = 200f,
        sweepAngle = 140f,
        useCenter = false,
        topLeft = Offset(ox + w * 0.50f - midR, baseY - midR * 1.75f),
        size = androidx.compose.ui.geometry.Size(midR * 2f, midR * 2f),
        style = Stroke(width = h * 0.04f, cap = StrokeCap.Round),
    )
}
