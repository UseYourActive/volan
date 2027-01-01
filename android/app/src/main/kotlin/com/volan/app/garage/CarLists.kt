package com.volan.app.garage

import com.volan.app.api.ApiProblem
import com.volan.app.api.Calls
import com.volan.app.api.OwnCode
import com.volan.app.generated.garage.v1.apis.MakesApi
import com.volan.app.shared.Entry
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/**
 * A list to choose from.
 *
 * @param entries null as long as the service did not say them
 * @param problem why they could not be read
 */
data class Choices(
    val entries: List<Entry>? = null,
    val problem: ApiProblem? = null,
)

/** @param modelsOf the key of the make that has these [models] */
data class CarChoices(
    val makes: Choices = Choices(),
    val modelsOf: String = "",
    val models: Choices = Choices(),
) {
    /** The makes are asked for whenever a form opens, so they also say whether the server can be reached. */
    val noConnection get() = makes.problem?.code in setOf(OwnCode.NO_CONNECTION, OwnCode.NO_ANSWER_IN_TIME)
}

/** The makes, and the models of one of them. */
class CarLists(
    private val calls: Calls,
    private val scope: CoroutineScope,
) {
    private val shown = MutableStateFlow(CarChoices())
    private var readingMakes: Job? = null
    private var readingModels: Job? = null
    val state = shown.asStateFlow()

    /** What was read before stays until the answer is there, and after a failure. */
    fun readMakes() {
        if (readingMakes?.isActive == true) return
        readingMakes =
            scope.launch {
                val read =
                    read({ it.makes.entries }) { ask(::MakesApi) { listMakes().makes.map { Entry(it.key, it.name, it.searchNames) } } }
                shown.update { it.copy(makes = read) }
            }
    }

    /** @param again also when this list was asked for before */
    fun readModels(
        makeKey: String,
        again: Boolean = false,
    ) {
        if (makeKey.isEmpty() || (shown.value.modelsOf == makeKey && !again)) return
        readingModels?.cancel()
        shown.update { it.copy(modelsOf = makeKey, models = Choices()) }
        readingModels =
            scope.launch {
                val read =
                    read({ null }) { ask(::MakesApi) { listModels(makeKey).models.map { Entry(it.key, it.name, it.searchNames) } } }
                shown.update { if (it.modelsOf == makeKey) it.copy(models = read) else it }
            }
    }

    private suspend fun read(
        before: (CarChoices) -> List<Entry>?,
        call: suspend Calls.() -> List<Entry>,
    ) = try {
        Choices(calls.call())
    } catch (e: ApiProblem) {
        Choices(before(shown.value), e)
    }
}
