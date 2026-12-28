package io.github.dankirberger.danland.tv

import java.io.IOException
import java.net.ConnectException
import java.net.UnknownHostException
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runInterruptible
import kotlinx.serialization.SerializationException
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request

/** A failure with text that's ready to show. */
class FeedException(message: String) : Exception(message)

private val client = OkHttpClient.Builder()
    // dan-land gives each service 5-8 seconds, and some take multiple requests
    .callTimeout(20, TimeUnit.SECONDS)
    .readTimeout(20, TimeUnit.SECONDS)
    .build()

suspend fun fetchFeed(server: HttpUrl): Feed = fetchEndpoint(
    server = server,
    path = "/api/v1/dashboard",
    notFoundMessage = "That server has no TV dashboard. If it's dan-land, it needs updating.",
    parse = ::parseFeed,
)

suspend fun fetchWeather(server: HttpUrl): WeatherForecast = fetchEndpoint(
    server = server,
    path = "/api/v1/weather",
    notFoundMessage = "Weather isn't configured on dan-land yet. Set a US ZIP code in Settings.",
    parse = ::parseWeather,
)

private suspend fun <T> fetchEndpoint(
    server: HttpUrl,
    path: String,
    notFoundMessage: String,
    parse: (String) -> T,
): T {
    val request = Request.Builder().url(server.resolve(path)!!).build()
    try {
        return runInterruptible(Dispatchers.IO) {
            client.newCall(request).execute().use { response ->
                if (response.code == 404) {
                    throw FeedException(notFoundMessage)
                }
                if (!response.isSuccessful) {
                    throw FeedException("dan-land answered with an error (HTTP ${response.code}).")
                }
                parse(response.body.string())
            }
        }
    } catch (e: FeedException) {
        throw e
    } catch (_: SerializationException) {
        throw FeedException("Something answered, but it isn't dan-land. Check the port.")
    } catch (_: UnknownHostException) {
        throw FeedException("Couldn't find that address.")
    } catch (_: ConnectException) {
        throw FeedException("Nothing is answering at that address. Check the port.")
    } catch (_: SSLException) {
        throw FeedException("Couldn't make a secure connection. Try http:// instead of https://.")
    } catch (_: IOException) {
        throw FeedException("dan-land didn't answer.")
    }
}

/**
 * Typing on a TV is slow, so the scheme is optional. Tailscale names are https
 * (Tailscale Serve), anything else is assumed to be plain http on the LAN.
 */
fun parseServer(input: String): HttpUrl? {
    val text = input.trim()
    if (text.isEmpty()) return null
    val hasScheme = "://" in text
    val url = (if (hasScheme) text else "http://$text").toHttpUrlOrNull() ?: return null
    val base = url.newBuilder().encodedPath("/").query(null).fragment(null)
    if (!hasScheme && url.host.endsWith(".ts.net") && url.port == 80) {
        base.scheme("https").port(443)
    }
    return base.build()
}
