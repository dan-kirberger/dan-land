package io.github.dankirberger.danland.tv

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.edit
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import java.time.LocalTime
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.delay
import okhttp3.HttpUrl

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { DanLandTheme { App() } }
    }
}

private sealed interface Screen {
    data object Dashboard : Screen
    data object Weather : Screen
}

@Composable
private fun App() {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("settings", Context.MODE_PRIVATE) }
    var server by remember { mutableStateOf(prefs.getString("server", null)?.let(::parseServer)) }
    var editing by remember { mutableStateOf(false) }
    var screen by remember { mutableStateOf<Screen>(Screen.Dashboard) }

    val current = server
    if (current == null || editing) {
        BackHandler(enabled = editing) { editing = false }
        SetupScreen(
            initial = current?.toString().orEmpty(),
            onConnected = {
                prefs.edit { putString("server", it.toString()) }
                server = it
                editing = false
                screen = Screen.Dashboard
            },
        )
    } else {
        val dashboardState = pollFeed(current)
        when (screen) {
            Screen.Dashboard -> DashboardScreen(
                server = current,
                state = dashboardState,
                onOpenDestination = { destination ->
                    if (destination == "weather") screen = Screen.Weather
                },
                onChangeServer = { editing = true },
            )
            Screen.Weather -> {
                BackHandler { screen = Screen.Dashboard }
                WeatherScreen(
                    server = current,
                    onBack = { screen = Screen.Dashboard },
                )
            }
        }
    }
}

data class DashboardState(
    val feed: Feed? = null,
    /** When `feed` arrived. Older than now if refreshes are failing. */
    val updatedAt: LocalTime? = null,
    val error: String? = null,
)

/** Refreshes while the app is on screen. A failed refresh keeps the last data. */
@Composable
private fun pollFeed(server: HttpUrl): DashboardState {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val state by produceState(DashboardState(), server) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            while (true) {
                value = try {
                    DashboardState(feed = fetchFeed(server), updatedAt = LocalTime.now())
                } catch (e: FeedException) {
                    value.copy(error = e.message)
                }
                delay(if (value.error == null) 30.seconds else 10.seconds)
            }
        }
    }
    return state
}
