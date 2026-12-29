package io.github.dankirberger.danland.tv

import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.view.KeyEvent
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import com.github.takahirom.roborazzi.captureRoboImage
import java.io.ByteArrayOutputStream
import java.util.Locale
import java.util.TimeZone
import kotlinx.serialization.json.Json
import mockwebserver3.Dispatcher
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import mockwebserver3.RecordedRequest
import okio.Buffer
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Runs the real app against a fake dan-land, driven with remote-control keys.
 * `./gradlew recordRoborazziDebug` also saves screenshots to
 * app/build/outputs/roborazzi.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
// A 1080p TV on the Shield's Android version
@Config(sdk = [30], qualifiers = "w960dp-h540dp-land-television-xhdpi")
class AppTest {
    @get:Rule val compose = createEmptyComposeRule()

    private val server = MockWebServer()
    @Volatile private var feed: MockResponse = json(fixture())
    @Volatile private var weather: MockResponse = json(weatherFixture())
    private val context = ApplicationProvider.getApplicationContext<Context>()
    private lateinit var scenario: ActivityScenario<MainActivity>

    @Before fun setUp() {
        Locale.setDefault(Locale.US)
        TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"))
        // Makes Compose scroll the way it does on a TV
        shadowOf(context.packageManager).setSystemFeature(PackageManager.FEATURE_LEANBACK, true)
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest) = when (request.url.encodedPath) {
                "/api/v1/dashboard" -> feed
                "/api/v1/weather" -> weather
                "/api/tautulli/image" -> poster(request.url.queryParameter("img").hashCode())
                else -> MockResponse(code = 404)
            }
        }
        server.start()
    }

    @After fun tearDown() {
        scenario.close()
        server.close()
    }

    @Test fun setUpThenBrowseWithTheRemote() {
        launch()
        compose.onNodeWithText("Connect to dan-land").assertIsDisplayed()
        val field = compose.onNodeWithContentDescription("Server address")
        field.assertIsFocused()
        shot("setup")
        field.performTextInput("${server.hostName}:${server.port}")
        field.performImeAction()

        waitFor("Big Buck Bunny")
        compose.onNodeWithText("Big Buck Bunny").assertIsFocused()
        shot("dashboard", artwork = true)

        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("44° · Partly Cloudy").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("demo-nas").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_RIGHT)
        compose.onNodeWithText("Workhorse").assertIsFocused()

        // Past "Requests", which has a message but nothing to focus
        repeat(3) { press(KeyEvent.KEYCODE_DPAD_DOWN) }
        compose.onNodeWithText("Demo Title 1").assertIsFocused()
        compose.onNodeWithText("Seerr: Timed out.").assertIsDisplayed()
        shot("scrolled", artwork = true)

        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("Change server").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_CENTER)
        compose.onNodeWithText("Connect to dan-land").assertIsDisplayed()
        press(KeyEvent.KEYCODE_BACK)
        waitFor("Big Buck Bunny")
    }

    @Test fun opensWeatherForecastFromDashboardAndBrowsesDays() {
        saveServer()
        launch()
        waitFor("Big Buck Bunny")

        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("44° · Partly Cloudy").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_CENTER)

        waitFor("Demo City, US")
        compose.onNodeWithText("Wind Advisory in effect until 7 PM EST").assertIsDisplayed()
        compose.onNodeWithText("Hourly").assertIsDisplayed()
        compose.onNodeWithText("← Dashboard").assertIsFocused()
        shot("weather")

        // Move down into Hourly, then into 7-Day Forecast and highlight Sunday
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("Now").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("Today").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_RIGHT)
        press(KeyEvent.KEYCODE_DPAD_RIGHT)
        compose.onNodeWithText("Sunday").assertIsFocused()
        compose.onNodeWithText("Rain likely, mainly after noon.", substring = true).assertIsDisplayed()
        shot("weather-7day")

        // Remote Back returns straight to the dashboard
        press(KeyEvent.KEYCODE_BACK)
        waitFor("Big Buck Bunny")
    }

    @Test fun remembersTheServerAndExplainsWhenItsDown() {
        saveServer()
        feed = MockResponse(code = 500)
        launch()
        waitFor("dan-land answered with an error (HTTP 500).")
        compose.onNodeWithText("Change server").assertIsFocused()

        // Recovers by itself
        feed = json(fixture())
        compose.mainClock.advanceTimeBy(11_000)
        waitFor("Big Buck Bunny")
        compose.onNodeWithText("Big Buck Bunny").assertIsFocused()

        // And keeps showing the last data, and your place, if it goes away again
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        feed = MockResponse(code = 500)
        compose.mainClock.advanceTimeBy(31_000)
        waitFor("dan-land answered with an error (HTTP 500). Showing data from", substring = true)
        compose.onNodeWithText("demo-nas").assertIsFocused()
        shot("offline", artwork = true)
    }

    /** Downloads finish and posters change while someone is looking at them. */
    @Test fun keepsTheRemoteWorkingWhenARefreshRemovesCards() {
        saveServer()
        fun posters(ids: IntRange) = Section(
            id = "posters",
            title = "Posters",
            layout = "posters",
            items = ids.map { Item(id = "$it", title = "Poster $it") },
        )
        val other = Section(id = "other", title = "Other", items = listOf(Item(id = "x", title = "Other card")))
        fun serve(vararg sections: Section) {
            feed = json(Json.encodeToString(Feed(sections.toList())))
        }
        serve(posters(1..20), other)
        launch()
        waitFor("Poster 1")
        repeat(14) { press(KeyEvent.KEYCODE_DPAD_RIGHT) }
        compose.onNodeWithText("Poster 15").assertIsFocused()

        // The card we left the row on is gone, and its first card is off screen
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("Other card").assertIsFocused()
        serve(posters(1..14), other.copy(title = "Refreshed once"))
        compose.mainClock.advanceTimeBy(31_000)
        waitFor("Refreshed once")
        press(KeyEvent.KEYCODE_DPAD_UP)
        compose.onNode(isFocused()).assertTextContains("Poster", substring = true)

        // The focused card itself is gone
        serve(posters(30..32), other.copy(title = "Refreshed twice"))
        compose.mainClock.advanceTimeBy(31_000)
        waitFor("Refreshed twice")
        compose.onNodeWithText("Poster 30").assertIsFocused()
        press(KeyEvent.KEYCODE_DPAD_DOWN)
        compose.onNodeWithText("Other card").assertIsFocused()
    }

    @Test fun rejectsAServerThatIsntDanLand() {
        feed = json("<html>router login</html>")
        launch()
        val field = compose.onNodeWithContentDescription("Server address")
        field.performTextInput("${server.hostName}:${server.port}")
        field.performImeAction()
        waitFor("Something answered, but it isn't dan-land. Check the port.")
    }

    private fun saveServer() = context.getSharedPreferences("settings", Context.MODE_PRIVATE).edit()
        .putString("server", server.url("/").toString()).commit()

    private fun launch() {
        scenario = ActivityScenario.launch(MainActivity::class.java)
    }

    private fun waitFor(text: String, substring: Boolean = false) =
        compose.waitUntilAtLeastOneExists(hasText(text, substring), timeoutMillis = 10_000)

    private fun press(key: Int) {
        scenario.onActivity {
            it.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, key))
            it.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, key))
        }
        compose.waitForIdle()
    }

    private fun shot(name: String, artwork: Boolean = false) {
        if (artwork) Thread.sleep(1_000) // Coil loads outside Compose's idea of idle
        compose.waitForIdle()
        compose.onRoot().captureRoboImage("build/outputs/roborazzi/$name.png")
    }

    private fun json(body: String) =
        MockResponse.Builder().setHeader("Content-Type", "application/json").body(body).build()

    /** A made-up gradient, so no real artwork ends up in screenshots. */
    private fun poster(seed: Int): MockResponse {
        val hue = Math.floorMod(seed * 47, 360).toFloat()
        val paint = Paint().apply {
            shader = LinearGradient(
                0f, 0f, 240f, 360f,
                Color.HSVToColor(floatArrayOf(hue, 0.6f, 0.8f)),
                Color.HSVToColor(floatArrayOf((hue + 50) % 360, 0.7f, 0.3f)),
                Shader.TileMode.CLAMP,
            )
        }
        val bitmap = Bitmap.createBitmap(240, 360, Bitmap.Config.ARGB_8888)
        Canvas(bitmap).drawRect(0f, 0f, 240f, 360f, paint)
        val png = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return MockResponse.Builder().setHeader("Content-Type", "image/png")
            .body(Buffer().write(png.toByteArray())).build()
    }
}
