package io.github.dankirberger.danland.tv

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

// Mirrors src/lib/feed/types.ts in the web app. The server is usually newer than
// this app, so unknown fields are ignored, and `layout`, `tone`, and
// `destination` stay strings so values added later don't break parsing.

@Serializable
data class Feed(val sections: List<Section> = emptyList())

@Serializable
data class Section(
    val id: String,
    val title: String,
    val layout: String = "cards",
    val items: List<Item> = emptyList(),
    val messages: List<String> = emptyList(),
)

@Serializable
data class Item(
    val id: String,
    val title: String,
    val subtitle: String? = null,
    val detail: String? = null,
    val date: String? = null,
    val progress: Float? = null,
    val image: String? = null,
    val tone: String? = null,
    val destination: String? = null,
)

/** Destinations this version of the TV app knows how to open. */
fun supportsDestination(destination: String?): Boolean = destination == "weather"

private val json = Json { ignoreUnknownKeys = true }

fun parseFeed(body: String): Feed = json.decodeFromString(body)
