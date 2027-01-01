package com.volan.app.shared

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Something worked, and the next page says so.
 *
 * @param what a word of the feature that says it
 * @param name of the thing, when the sentence has one
 */
@Serializable
data class Said(
    val what: String,
    val name: String = "",
)

/** @param session of whom and when the drafts are: another one means that the process or the sign-in ended in between */
@Serializable
private data class Saved(
    val pages: List<String> = emptyList(),
    val drafts: Map<String, Draft> = emptyMap(),
    val said: Said? = null,
    val person: String? = null,
    val session: String? = null,
)

/**
 * Where somebody is in the app and what they typed there. Android keeps it while the phone is turned and when it ends the process in
 * the background. It stands above the way into Volan, so that it is still there when somebody has to sign in again, and it
 * belongs to one person: [openFor] empties it for everybody else.
 */
@Stable
class Place private constructor(
    private var saved: Saved,
) {
    constructor() : this(Saved())

    private var shown by mutableStateOf(saved)

    /** The pages above the first one; the last one is open. */
    val pages get() = shown.pages
    val said get() = shown.said

    fun draft(name: String): Draft? = shown.drafts[name]

    /** Goes to [page], which lies above the one that is open. */
    fun open(page: String) = change { copy(pages = pages + page, said = null) }

    /** Goes one page back, and says there what worked. */
    fun back(said: Said? = null) = change { copy(pages = pages.dropLast(1), said = said) }

    fun say(said: Said?) = change { copy(said = said) }

    /** Null forgets it: it is saved, or the person threw it away. */
    fun keep(
        name: String,
        draft: Draft?,
    ) = change { copy(drafts = if (draft == null) drafts - name else drafts + (name to draft)) }

    /**
     * Somebody is signed in. What was typed stays for the same person. Was it typed while the person
     * was not known yet, it depends on the call that first names a person: with the same [session] as the call before, what was typed
     * stays; with another one it is emptied, because somebody else may be there.
     *
     * @param person null as long as the sign-in did not say who
     * @param session another one after each end of the process or of the sign-in
     */
    fun openFor(
        person: String?,
        session: String,
    ) {
        val before = saved.session
        val known = saved.person
        val again = before != null && before != session
        val mayBeAnother = person != null && person != known && (known != null || again)
        if (mayBeAnother) return change { Saved(person = person, session = session) }
        change {
            copy(
                person = person ?: known,
                session = session,
                drafts = if (again) drafts.mapValues { (_, draft) -> draft.copy(kept = draft.changed) } else drafts,
            )
        }
    }

    /** The person signs out. */
    fun clear() = change { Saved() }

    private fun change(to: Saved.() -> Saved) {
        saved = saved.to()
        shown = saved
    }

    companion object {
        private val SAVER =
            Saver<Place, String>(
                save = { Json.encodeToString(Saved.serializer(), it.saved) },
                restore = { text -> Place(runCatching { Json.decodeFromString(Saved.serializer(), text) }.getOrDefault(Saved())) },
            )

        @Composable
        fun remembered(): Place = rememberSaveable(saver = SAVER) { Place() }
    }
}
