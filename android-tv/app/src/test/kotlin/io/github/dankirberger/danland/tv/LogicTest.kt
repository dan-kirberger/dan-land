package io.github.dankirberger.danland.tv

import java.time.LocalDateTime
import java.time.ZoneId
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

/** Written by src/lib/feed/build.test.ts, so it's exactly what the server sends. */
fun fixture(): String =
    checkNotNull(LogicTest::class.java.getResource("/dashboard.json")).readText()

class LogicTest {
    @Before fun locale() = Locale.setDefault(Locale.US)

    @Test fun readsTheFeedTheServerSends() {
        val sections = parseFeed(fixture()).sections
        assertEquals(
            listOf("now-playing", "systems", "downloads", "upcoming", "requests", "recently-added"),
            sections.map { it.id },
        )
        assertEquals(63.2f, sections[1].items[0].progress)
        assertEquals("posters", sections[5].layout)
    }

    @Test fun toleratesANewerServer() {
        val feed = parseFeed(
            """{"new":1,"sections":[{"id":"a","title":"A","layout":"hologram","extra":{},
               "items":[{"id":"1","title":"One","tone":"plaid","more":[2]}]}]}""",
        )
        assertEquals("One", feed.sections[0].items[0].title)
        assertEquals(Palette.muted, Palette.tone(feed.sections[0].items[0].tone))
    }

    @Test fun fillsInTheRestOfAServerAddress() {
        fun parse(text: String) = parseServer(text)?.toString()
        assertEquals("http://192.168.1.10:8795/", parse(" 192.168.1.10:8795 "))
        assertEquals("http://nas:8795/", parse("http://nas:8795/settings?x=1"))
        assertEquals("https://dan-land.example.ts.net/", parse("dan-land.example.ts.net"))
        assertEquals("http://dan-land.example.ts.net:8795/", parse("dan-land.example.ts.net:8795"))
        assertNull(parse(""))
        assertNull(parse("http://"))
        assertNull(parse("not an address"))
    }

    @Test fun showsDatesInTheTvsTimeZone() {
        val now = LocalDateTime.parse("2026-12-25T10:00")
        fun format(value: String, is24Hour: Boolean = false) =
            formatDate(value, now, ZoneId.of("America/New_York"), is24Hour)
        assertEquals("Today 8:00 PM", format("2026-12-26T01:00:00Z"))
        assertEquals("Today 20:00", format("2026-12-26T01:00:00Z", is24Hour = true))
        assertEquals("Tomorrow", format("2026-12-26"))
        assertEquals("Mon", format("2026-12-28"))
        assertEquals("Jan 4", format("2027-01-04"))
        assertEquals("soon", format("soon"))
    }
}
