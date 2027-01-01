package com.volan.app.shared

import java.text.Normalizer

/** One thing of a list of the service: its [key] never changes, its names are what people look for. */
data class Entry(
    val key: String,
    val name: String,
    val searchNames: List<String> = emptyList(),
)

/** What does not count, as in the service: marks on letters, spaces and hyphens. */
private val NOT_COUNTED = Regex("""[\p{M}\p{Z}\s\p{Pd}]""")

private fun comparable(name: String) = Normalizer.normalize(name, Normalizer.Form.NFD).replace(NOT_COUNTED, "").lowercase()

private val Entry.names get() = (listOf(name) + searchNames).map(::comparable)

/** The entries with a name that has this text in it. Those with a name that begins with it come first. */
fun List<Entry>.search(text: String): List<Entry> {
    val wanted = comparable(text)
    val (begin, rest) =
        filter { entry ->
            entry.names.any { wanted in it }
        }.partition { entry -> entry.names.any { it.startsWith(wanted) } }
    return begin + rest
}

/** The entry this text means, when it is exactly one. Its own name counts before a name that others may have too. */
fun List<Entry>.meant(text: String): Entry? {
    val wanted = comparable(text)
    return filter { comparable(it.name) == wanted }.ifEmpty { filter { wanted in it.names } }.singleOrNull()
}
