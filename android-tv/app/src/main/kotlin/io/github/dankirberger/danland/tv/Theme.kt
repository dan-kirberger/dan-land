package io.github.dankirberger.danland.tv

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.tv.material3.LocalContentColor
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.darkColorScheme

/** The web dashboard's palette (Tailwind zinc and amber). */
object Palette {
    val background = Color(0xFF09090B)
    val card = Color(0xFF18181B)
    val border = Color(0xFF27272A)
    val track = Color(0xFF3F3F46)
    val muted = Color(0xFFA1A1AA)
    val text = Color(0xFFF4F4F5)
    val accent = Color(0xFFF59E0B)

    /** An unknown tone (from a newer server) is just grey. */
    fun tone(name: String?): Color = when (name) {
        "good" -> Color(0xFF34D399)
        "active" -> Color(0xFF38BDF8)
        "warning" -> Color(0xFFFBBF24)
        "bad" -> Color(0xFFF87171)
        else -> muted
    }
}

@Composable
fun DanLandTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Palette.accent,
            onPrimary = Palette.background,
            background = Palette.background,
            onBackground = Palette.text,
            surface = Palette.card,
            onSurface = Palette.text,
        ),
    ) {
        CompositionLocalProvider(LocalContentColor provides Palette.text) {
            Box(Modifier.fillMaxSize().background(Palette.background)) { content() }
        }
    }
}
