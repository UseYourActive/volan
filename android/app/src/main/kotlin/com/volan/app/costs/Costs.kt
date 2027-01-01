package com.volan.app.costs

import android.os.SystemClock
import com.volan.app.api.ApiProblem
import com.volan.app.api.Calls
import com.volan.app.api.tried
import com.volan.app.garage.KeptGarage
import com.volan.app.garage.NO_CAR
import com.volan.app.garage.OLD
import com.volan.app.garage.dayOf
import com.volan.app.generated.garage.v1.apis.CostsApi
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.Clock
import java.time.Duration
import java.util.UUID
import com.volan.app.generated.garage.v1.models.Costs as CostsOfTheService

/** With these codes the service says that the caller has no such car. */
private val NOT_THEIRS = setOf(NO_CAR, "NOT_ALLOWED")

/** What one kind or one month cost; [name] is the word of the contract, such as `FUEL`, or a month such as `2026-03`. */
data class Cost(
    val name: String,
    val cents: Long,
)

/**
 * What the service said about one time. Every amount is one of the service.
 *
 * @param readAt in milliseconds
 * @param until the last day that counts, as days since 1970
 * @param months the oldest first
 * @param kilometres null without two different readings, and then there is no [centsPer100Km]
 */
data class CostsOfTime(
    val readAt: Long,
    val until: Long,
    val totalCents: Long,
    val kinds: List<Cost>,
    val months: List<Cost>,
    val kilometres: Int? = null,
    val centsPer100Km: Long? = null,
)

/**
 * The page with the costs of one car.
 *
 * @param said null as long as nothing is known about this time
 * @param problem why it could not be read again
 * @param gone the service said that the person has no such car
 */
data class OpenCosts(
    val carId: String,
    val time: Time,
    val said: CostsOfTime? = null,
    val reading: Boolean = true,
    val problem: ApiProblem? = null,
    val gone: Boolean = false,
)

/**
 * What the open car costs: first what the phone kept, then what the service says. It works as the garage does, on the main
 * thread and as long as the process lives.
 *
 * @param calls to the server of the person
 * @param now the time since the phone was started
 * @param onGone called when the service said that the person has no such car
 */
class Costs(
    private val kept: KeptGarage,
    private val calls: () -> Calls,
    private val onGone: (carId: String) -> Unit,
    private val clock: Clock = Clock.systemUTC(),
    private val now: () -> Duration = { Duration.ofMillis(SystemClock.elapsedRealtime()) },
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val shownCosts = MutableStateFlow<OpenCosts?>(null)
    private var service: Calls? = null
    private var askedAt = Duration.ZERO
    private var reading: Job? = null

    /** The answers about the open car; null until it is known what the phone kept. */
    private var answers: Map<Time, CostsOfTime>? = null

    /** Null while no page with costs is open. */
    val shown = shownCosts.asStateFlow()

    init {
        kept.onForget(::forget)
    }

    /** Shows what the car cost in this time. An answer for the time before is thrown away. */
    fun open(
        carId: String,
        time: Time,
    ) {
        val before = shownCosts.value
        if (before?.carId == carId && before.time == time) return
        if (before?.carId != carId) answers = null
        shownCosts.value = OpenCosts(carId, time, answers?.get(time))
        read(carId, time)
    }

    /** The app came to the screen. What was read a moment ago is not read again. */
    fun seen() {
        if (now() - askedAt >= OLD) readAgain()
    }

    fun readAgain() {
        val open = shownCosts.value ?: return
        if (open.reading || open.gone) return
        shownCosts.value = open.copy(reading = true)
        read(open.carId, open.time)
    }

    fun close() {
        reading?.cancel()
        answers = null
        shownCosts.value = null
    }

    private fun read(
        carId: String,
        time: Time,
    ) {
        reading?.cancel()
        askedAt = now()
        reading =
            scope.launch {
                if (answers == null) {
                    val known = kept.use { costsOf(carId) }.orEmpty()
                    answers = known
                    shownCosts.update { it?.copy(said = known[time]) }
                }
                val (from, to) = time.days(dayOf(clock.instant()))
                tried { ask().ask(::CostsApi) { getCosts(UUID.fromString(carId), from.toString(), to.toString()) } }
                    .onSuccess { answer ->
                        val said = answer.kept(time)
                        answers = answers.orEmpty() + (time to said)
                        shownCosts.value = OpenCosts(carId, time, said, reading = false)
                        // By itself: whoever chooses the next time at once ends this coroutine, and the answer would not be kept
                        scope.launch { kept.use { putCosts(carId, time, said) } }
                    }.onFailure { problem ->
                        problem as ApiProblem
                        if (problem.code in NOT_THEIRS) {
                            answers = null
                            shownCosts.value = OpenCosts(carId, time, reading = false, gone = true)
                            onGone(carId)
                        } else {
                            shownCosts.update { it?.copy(reading = false, problem = problem) }
                        }
                    }
            }
    }

    private fun CostsOfTheService.kept(time: Time): CostsOfTime {
        val months = byMonth.map { Cost(it.month, it.totalCents) }
        return CostsOfTime(
            readAt = clock.millis(),
            until = to.toEpochDay(),
            totalCents = totalCents,
            kinds = byKind.map { Cost(it.kind.value, it.totalCents) },
            // Fifty years are asked for, and most cars are younger: the time before the first costs is left out
            months = if (time == Time.EVERYTHING) months.dropWhile { it.cents == 0L } else months,
            kilometres = kilometres,
            centsPer100Km = centsPer100Km,
        )
    }

    private fun ask() = service ?: calls().also { service = it }

    /** Nothing of the person stays, and no answer for them arrives any more. */
    private fun forget() {
        close()
        service = null
    }
}
