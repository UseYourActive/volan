package com.volan.app.shared

import com.volan.app.api.NewEntry
import kotlinx.serialization.Serializable

/**
 * What stands in a form, by the names of its fields. It is kept as text, so that it survives turning the phone and the end of the
 * process ([Place]). What is not typed yet follows [before]: when the service says something newer, only the typed fields stay.
 *
 * @param before what the form was opened with; empty for something new
 * @param typed only the fields that the person changed
 * @param key the `Idempotency-Key` of [sent]
 * @param sent what was sent last
 * @param kept whether it was typed before the process or the sign-in ended; the form then says so
 */
@Serializable
data class Draft(
    val before: Map<String, String> = emptyMap(),
    val typed: Map<String, String> = emptyMap(),
    val key: String? = null,
    val sent: String? = null,
    val kept: Boolean = false,
) {
    /** Whether something would be lost. A field that was typed back to what it was is not changed. */
    val changed get() = typed.any { (name, value) -> value != before[name].orEmpty() }

    operator fun get(name: String): String = typed[name] ?: before[name].orEmpty()

    fun with(vararg fields: Pair<String, String>) = copy(typed = typed + fields)

    /**
     * Before something new is sent: one key for one [content]. The same content again has the same key, so that a lost answer adds
     * nothing twice; a changed one is something else.
     */
    fun sending(content: String) = if (content == sent) this else copy(sent = content, key = NewEntry().key)
}
