package io.github.dankirberger.danland.tv

import android.text.format.DateFormat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.onClick as semanticsOnClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.tv.material3.Button
import androidx.tv.material3.ButtonDefaults
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text
import coil3.compose.AsyncImage
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import kotlinx.coroutines.delay
import okhttp3.HttpUrl

// TVs can crop the edges of the picture, so content stays inside these margins
private val EDGE = 48.dp
private val GAP = 16.dp

@Composable
fun DashboardScreen(
    server: HttpUrl,
    state: DashboardState,
    onOpenDestination: (String) -> Unit,
    onChangeServer: () -> Unit,
) {
    val list = remember { FocusRequester() }
    val sections = state.feed?.sections.orEmpty()
    val loaded = state.feed != null
    val ready = loaded || state.error != null

    var hasFocus by remember { mutableStateOf(false) }

    // The remote is dead unless something has focus. Start at the top. Both keys
    // only flip once, so a later refresh doesn't move you.
    LaunchedEffect(loaded, ready) {
        if (ready) list.requestFocus()
    }
    // A refresh can remove the focused card, and focus goes with it
    LaunchedEffect(state.feed) {
        withFrameNanos {} // until the new cards are laid out
        if (ready && !hasFocus) list.requestFocus()
    }

    Column {
        Header(state)
        LazyColumn(
            Modifier.focusRequester(list).onFocusChanged { hasFocus = it.hasFocus }.focusGroup(),
            contentPadding = PaddingValues(top = 8.dp, bottom = 27.dp),
            verticalArrangement = Arrangement.spacedBy(22.dp),
        ) {
            if (!ready) {
                item { Message("Connecting…") }
            } else if (loaded && sections.isEmpty()) {
                item { Message("No services are set up yet. Add them in dan-land's settings, in a browser.") }
            }
            // A repeated key crashes the list, so don't trust the server here
            items(sections.distinctBy { it.id }, key = { it.id }) {
                SectionRow(it, server, onOpenDestination)
            }
            if (ready) {
                item {
                    Button(
                        onClick = onChangeServer,
                        modifier = Modifier.padding(horizontal = EDGE),
                        colors = ButtonDefaults.colors(containerColor = Palette.card, contentColor = Palette.muted),
                    ) { Text("Change server") }
                }
            }
        }
    }
}

@Composable
private fun Header(state: DashboardState) {
    val format = timeFormat(DateFormat.is24HourFormat(LocalContext.current))
    val now by produceState(LocalTime.now()) {
        while (true) {
            delay(60_000L - System.currentTimeMillis() % 60_000L)
            value = LocalTime.now()
        }
    }
    Row(
        Modifier.fillMaxWidth().padding(start = EDGE, end = EDGE, top = 27.dp, bottom = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(GAP),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text("dan-land", color = Palette.accent, style = MaterialTheme.typography.titleLarge)
        Box(Modifier.weight(1f)) {
            state.error?.let { error ->
                val since = state.updatedAt?.let { " Showing data from ${format.format(it)}." }.orEmpty()
                Text(
                    error + since,
                    color = Palette.tone("warning"),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
        }
        Text(format.format(now), color = Palette.muted, style = MaterialTheme.typography.titleMedium)
    }
}

@Composable
private fun SectionRow(
    section: Section,
    server: HttpUrl,
    onOpenDestination: (String) -> Unit,
) {
    val first = remember { FocusRequester() }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            section.title,
            Modifier.padding(horizontal = EDGE),
            style = MaterialTheme.typography.titleMedium,
        )
        section.messages.forEach { Message(it) }
        if (section.items.isNotEmpty()) {
            LazyRow(
                // Moving into a row goes to its last focused card, or else its first
                Modifier.focusRestorer(first),
                // Vertical room for the focused card to grow without being clipped
                contentPadding = PaddingValues(horizontal = EDGE, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(GAP),
            ) {
                itemsIndexed(section.items.distinctBy { it.id }, key = { _, item -> item.id }) { index, item ->
                    val modifier = if (index == 0) Modifier.focusRequester(first) else Modifier
                    val onClick = item.destination
                        ?.takeIf(::supportsDestination)
                        ?.let { dest -> { onOpenDestination(dest) } }
                    if (section.layout == "posters") {
                        PosterCard(item, server, onClick, modifier)
                    } else {
                        TextCard(item, server, onClick, modifier)
                    }
                }
            }
        }
    }
}

@Composable
private fun Message(text: String) {
    Text(
        text,
        Modifier.padding(horizontal = EDGE),
        color = Palette.muted,
        style = MaterialTheme.typography.bodyMedium,
    )
}

/**
 * Cards take focus so the remote can scroll. Cards with a supported destination
 * open a dedicated screen when pressed with D-pad center / Enter.
 */
@Composable
private fun Modifier.focusCard(
    onClick: (() -> Unit)? = null,
    onFocusChange: (Boolean) -> Unit = {},
): Modifier {
    var focused by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(if (focused) 1.04f else 1f, label = "focus")
    val shape = RoundedCornerShape(12.dp)
    val activation = if (onClick != null) {
        Modifier
            .onKeyEvent { event ->
                val isSelect = event.key == Key.DirectionCenter ||
                    event.key == Key.Enter ||
                    event.key == Key.NumPadEnter
                if (isSelect && event.type == KeyEventType.KeyUp) {
                    onClick()
                    true
                } else {
                    false
                }
            }
            .pointerInput(onClick) { detectTapGestures(onTap = { onClick() }) }
    } else {
        Modifier
    }
    return this
        .scale(scale)
        .onFocusChanged {
            focused = it.isFocused
            onFocusChange(it.isFocused)
        }
        .then(activation)
        .focusable()
        .semantics(mergeDescendants = true) {
            if (onClick != null) {
                semanticsOnClick {
                    onClick()
                    true
                }
            }
        }
        .clip(shape)
        .background(Palette.card)
        .border(if (focused) 2.dp else 1.dp, if (focused) Palette.accent else Palette.border, shape)
}

@Composable
private fun TextCard(
    item: Item,
    server: HttpUrl,
    onClick: (() -> Unit)?,
    modifier: Modifier,
) {
    var focused by remember { mutableStateOf(false) }
    Row(modifier.size(width = 276.dp, height = 112.dp).focusCard(onClick) { focused = it }) {
        if (item.image != null) {
            Artwork(item.image, server, Modifier.fillMaxHeight().width(75.dp))
        }
        Column(
            Modifier.weight(1f).fillMaxHeight().padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.Top,
            ) {
                Text(
                    item.title,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.titleSmall,
                    modifier = Modifier.weight(1f),
                )
                if (onClick != null) {
                    Text(
                        "›",
                        color = if (focused) Palette.accent else Palette.muted,
                        style = MaterialTheme.typography.titleMedium,
                    )
                }
            }
            item.subtitle?.let {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (item.tone != null) {
                        Box(Modifier.size(7.dp).background(Palette.tone(item.tone), CircleShape))
                        Spacer(Modifier.width(6.dp))
                    }
                    CardLine(it, Palette.tone(item.tone))
                }
            }
            item.detail?.let { CardLine(it, Palette.muted) }
            item.date?.let {
                val is24Hour = DateFormat.is24HourFormat(LocalContext.current)
                CardLine(formatDate(it, LocalDateTime.now(), ZoneId.systemDefault(), is24Hour), Palette.accent)
            }
            Spacer(Modifier.weight(1f))
            item.progress?.let { ProgressBar(it, Palette.tone(item.tone)) }
        }
    }
}

@Composable
private fun PosterCard(
    item: Item,
    server: HttpUrl,
    onClick: (() -> Unit)?,
    modifier: Modifier,
) {
    Column(modifier.width(120.dp).focusCard(onClick)) {
        Artwork(item.image, server, Modifier.size(width = 120.dp, height = 180.dp))
        Column(Modifier.padding(horizontal = 10.dp, vertical = 8.dp)) {
            CardLine(item.title, Palette.text)
            CardLine(item.subtitle.orEmpty(), Palette.muted)
        }
    }
}

@Composable
private fun CardLine(text: String, color: Color) {
    Text(
        text,
        color = color,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        style = MaterialTheme.typography.bodySmall,
    )
}

/** `path` is a path on dan-land. */
@Composable
private fun Artwork(path: String?, server: HttpUrl, modifier: Modifier) {
    AsyncImage(
        model = path?.let { server.resolve(it)?.toString() },
        contentDescription = null,
        modifier = modifier.background(Palette.border),
        contentScale = ContentScale.Crop,
    )
}

@Composable
private fun ProgressBar(percent: Float, color: Color) {
    Box(Modifier.fillMaxWidth().height(4.dp).clip(CircleShape).background(Palette.track)) {
        Box(Modifier.fillMaxWidth((percent / 100).coerceIn(0f, 1f)).fillMaxHeight().background(color))
    }
}
