package com.volan.app.shared

import com.volan.app.api.ApiProblem
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * Sends what a person wants changed, one thing after the other. It lives as long as the process, so that an answer also arrives
 * while the phone is turned.
 */
class Sending(
    private val scope: CoroutineScope,
) {
    /**
     * @param of what is being changed, or was last
     * @param done what the page says now that it worked; the page calls [clear] once it did
     */
    data class State(
        val of: String = "",
        val working: Boolean = false,
        val problem: ApiProblem? = null,
        val done: Said? = null,
    )

    private val shown = MutableStateFlow(State())
    val state = shown.asStateFlow()

    /** Does nothing while something else is on its way. */
    fun send(
        of: String,
        call: suspend () -> Said,
    ) {
        if (shown.value.working) return
        shown.value = State(of, working = true)
        scope.launch {
            shown.value =
                try {
                    State(of, done = call())
                } catch (e: ApiProblem) {
                    State(of, problem = e)
                }
        }
    }

    /** The page said it, or is left. What is on its way goes on. */
    fun clear() = shown.update { if (it.working) it else State() }
}
