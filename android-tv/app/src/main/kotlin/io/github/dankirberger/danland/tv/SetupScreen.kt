package io.github.dankirberger.danland.tv

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.tv.material3.Button
import androidx.tv.material3.MaterialTheme
import androidx.tv.material3.Text
import kotlinx.coroutines.launch
import okhttp3.HttpUrl

@Composable
fun SetupScreen(initial: String, onConnected: (HttpUrl) -> Unit) {
    var address by remember { mutableStateOf(initial) }
    var error by remember { mutableStateOf<String?>(null) }
    var connecting by remember { mutableStateOf(false) }
    var fieldFocused by remember { mutableStateOf(false) }
    val field = remember { FocusRequester() }
    val scope = rememberCoroutineScope()

    LaunchedEffect(Unit) { field.requestFocus() }

    fun connect() {
        if (connecting) return
        val server = parseServer(address)
        if (server == null) {
            error = "That isn't a valid address."
            return
        }
        connecting = true
        error = null
        scope.launch {
            try {
                fetchFeed(server)
                onConnected(server)
            } catch (e: FeedException) {
                error = e.message
            } finally {
                connecting = false
            }
        }
    }

    // Kept in the top half: the on-screen keyboard covers the bottom
    Column(
        Modifier.padding(horizontal = 48.dp, vertical = 40.dp).widthIn(max = 560.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text("Connect to dan-land", style = MaterialTheme.typography.headlineMedium)
        Text(
            "Enter the address you open dan-land with in a browser, including the port if it has one.",
            color = Palette.muted,
            style = MaterialTheme.typography.bodyLarge,
        )
        val shape = RoundedCornerShape(10.dp)
        BasicTextField(
            value = address,
            onValueChange = { address = it },
            modifier = Modifier
                .fillMaxWidth()
                .focusRequester(field)
                .onFocusChanged { fieldFocused = it.isFocused }
                .semantics { contentDescription = "Server address" }
                .background(Palette.card, shape)
                .border(2.dp, if (fieldFocused) Palette.accent else Palette.border, shape)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            singleLine = true,
            textStyle = MaterialTheme.typography.titleMedium.copy(color = Palette.text),
            cursorBrush = SolidColor(Palette.accent),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go),
            keyboardActions = KeyboardActions(onGo = { connect() }),
            decorationBox = { input ->
                if (address.isEmpty()) {
                    Text("192.168.1.10:8795", color = Palette.track, style = MaterialTheme.typography.titleMedium)
                }
                input()
            },
        )
        Button(onClick = ::connect) { Text(if (connecting) "Connecting…" else "Connect") }
        error?.let { Text(it, color = Palette.tone("bad"), style = MaterialTheme.typography.bodyLarge) }
    }
}
