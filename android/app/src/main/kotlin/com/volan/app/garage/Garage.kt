package com.volan.app.garage

import android.os.SystemClock
import com.volan.app.api.ApiProblem
import com.volan.app.api.Calls
import com.volan.app.generated.garage.v1.apis.CarsApi
import com.volan.app.generated.garage.v1.apis.DeadlinesApi
import com.volan.app.generated.garage.v1.models.DeadlineReason
import com.volan.app.generated.garage.v1.models.Deadlines
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.cancel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.Clock
import java.time.Duration
import java.util.UUID
import com.volan.app.generated.garage.v1.models.Car as CarOfTheService

/** The cars that one call brings, and the most that the service gives at once. */
private const val PAGE = 20
private const val LARGEST_PAGE = 100

/** Whoever comes back to the app after this time sees it read again. */
private val OLD = Duration.ofMinutes(5)

private const val NO_CAR = "CAR_NOT_FOUND"
private const val NOT_ALLOWED = "NOT_ALLOWED"

/** The service answered 404 or 403 for a car: for this person there is none. */
internal val ApiProblem.isGone get() = code == NO_CAR || code == NOT_ALLOWED

/**
 * A list as the page shows it.
 *
 * @param all null as long as the service never said it; an empty list means that it said "none"
 * @param readAt in milliseconds
 * @param problem why it could not be read again
 */
data class Part<T>(
    val all: List<T>? = null,
    val readAt: Long? = null,
    val problem: ApiProblem? = null,
)

/**
 * The first page.
 *
 * @param nextAfter where the next page of the cars begins; null when all are here
 * @param reading whether the service is asked now
 */
data class Home(
    val papers: Part<Paper> = Part(),
    val cars: Part<Car> = Part(),
    val nextAfter: Long? = null,
    val reading: Boolean = true,
    val readingMore: Boolean = false,
    val moreProblem: ApiProblem? = null,
)

/**
 * The page of one car.
 *
 * @param car null as long as nothing is known about it
 * @param archivedAt in milliseconds
 * @param gone the service said that there is no such car for this person
 * @param said the last answer of the service; null as long as there is only what the phone kept
 */
data class OpenCar(
    val carId: String,
    val car: Car? = null,
    val archivedAt: Long? = null,
    val reading: Boolean = true,
    val problem: ApiProblem? = null,
    val gone: Boolean = false,
    val said: CarOfTheService? = null,
)

/**
 * The cars and papers of whoever is signed in: first what the phone kept, then what the service says. It lives as long as the
 * process, so that turning the phone reads nothing again. Everything runs on the main thread, one after the other.
 *
 * @param calls to the server of the person
 * @param now the time since the phone was started; it goes on when the clock of the phone is set
 */
class Garage(
    private val kept: KeptGarage,
    private val calls: () -> Calls,
    private val clock: Clock = Clock.systemUTC(),
    private val now: () -> Duration = { Duration.ofMillis(SystemClock.elapsedRealtime()) },
) {
    private val scope = newScope()
    private val shownHome = MutableStateFlow<Home?>(null)
    private val shownCar = MutableStateFlow<OpenCar?>(null)
    private val shownArchived = MutableStateFlow<Home?>(null)
    private val owned = HashMap<String, Any>()
    private var ownedScope = newScope()
    private var service: Calls? = null
    private var askedAt: Duration? = null
    private var reading: Job? = null
    private var readingMore: Job? = null
    private var readingCar: Job? = null
    private var readingArchived: Job? = null

    /** Null until it is known what the phone kept, which takes a moment. */
    val home = shownHome.asStateFlow()
    val car = shownCar.asStateFlow()

    /** The archived cars, as [Home.cars]. They are never kept on the phone; null until their page opens. */
    val archived = shownArchived.asStateFlow()

    /** Another one after each end of the process or of the sign-in. */
    var session = UUID.randomUUID().toString()
        private set

    init {
        kept.onForget = ::forget
    }

    /** The page came to the screen. What was read a moment ago is not read again. */
    fun seen() {
        val asked = askedAt
        if (asked == null || now() - asked >= OLD) {
            readAgain()
            readCarAgain()
        }
    }

    /**
     * What a feature needs longer than its page is shown. It is made at the first use and lives until the person signs out or the
     * process ends.
     */
    @Suppress("UNCHECKED_CAST")
    fun <T : Any> own(
        key: String,
        make: (calls: Calls, scope: CoroutineScope) -> T,
    ): T = owned.getOrPut(key) { make(ask(), ownedScope) } as T

    fun readAgain() {
        if (reading?.isActive == true) return
        readingMore?.cancel()
        askedAt = now()
        shownHome.update { it?.copy(reading = true, readingMore = false, moreProblem = null) }
        reading =
            scope.launch {
                if (shownHome.value == null) shownHome.value = kept.use { homeOf(this) } ?: Home()
                val shown =
                    shownHome.value
                        ?.cars
                        ?.all
                        .orEmpty()
                        .size
                coroutineScope {
                    val papers = async { tried { ask().ask(::DeadlinesApi) { listDeadlines() } } }
                    val cars = async { tried { firstCars(atLeast = shown) } }
                    accept(cars.await(), papers.await())
                }
            }
    }

    /** The next page of the cars. A failed one is only tried again when the person asks. */
    fun readMore(again: Boolean = false) {
        val home = shownHome.value ?: return
        val after = home.nextAfter ?: return
        if (home.reading || home.readingMore || (home.moreProblem != null && !again)) return
        shownHome.value = home.copy(readingMore = true, moreProblem = null)
        readingMore =
            scope.launch {
                val page = tried { pageOf(after, PAGE) }
                val before = shownHome.value ?: return@launch
                page
                    .onSuccess { (found, next) ->
                        val known = before.cars.all.orEmpty()
                        val ids = known.mapTo(HashSet()) { it.carId }
                        val added = found.filter { it.carId !in ids }.mapIndexed { i, car -> car.copy(place = known.size + i) }
                        // The time stays the one of the first page: the list is as old as its oldest part
                        val readAt = before.cars.readAt ?: clock.millis()
                        shownHome.value =
                            before.copy(cars = before.cars.copy(all = known + added), nextAfter = next, readingMore = false)
                        kept.use { addCars(added, Reading(Reading.CARS, readAt, next)) }
                    }.onFailure { shownHome.value = before.copy(readingMore = false, moreProblem = it as ApiProblem) }
            }
    }

    /** Shows the car [carId]. An answer for the one before is thrown away. */
    fun open(carId: String) {
        if (shownCar.value?.carId == carId) return
        shownCar.value =
            OpenCar(
                carId,
                shownHome.value
                    ?.cars
                    ?.all
                    ?.find { it.carId == carId },
            )
        readCar(carId)
    }

    fun readCarAgain() {
        val shown = shownCar.value ?: return
        if (!shown.reading) readCar(shown.carId)
    }

    fun close() {
        readingCar?.cancel()
        shownCar.value = null
    }

    private fun readCar(carId: String) {
        readingCar?.cancel()
        onOpen(carId) { it.copy(reading = true) }
        readingCar =
            scope.launch {
                if (shownCar.value?.car == null) {
                    val known = kept.use { car(carId) }
                    onOpen(carId) { it.copy(car = known) }
                }
                tried { ask().ask(::CarsApi) { getCar(UUID.fromString(carId)) } }
                    .onSuccess { acceptCar(carId, it) }
                    .onFailure { problem ->
                        problem as ApiProblem
                        if (problem.isGone) gone(carId, problem) else onOpen(carId) { it.copy(reading = false, problem = problem) }
                    }
            }
    }

    /** Asks the service before the car is changed, because a change replaces everything. What was read before does not count. */
    fun readToChange(carId: String) {
        onOpen(carId) { it.copy(said = null) }
        readCar(carId)
    }

    /** Stands first in the list at once; then everything is read again. An older answer would not have the car. */
    internal suspend fun added(answer: CarOfTheService) {
        reading?.cancel()
        readingMore?.cancel()
        val all = shownHome.value?.cars?.all
        if (all != null) {
            val car = answer.kept(place = (all.firstOrNull()?.place ?: 0) - 1)
            shownHome.update { it?.copy(cars = it.cars.copy(all = listOf(car) + all.filter { old -> old.carId != car.carId })) }
            kept.use { putCars(listOf(car)) }
        }
        readAgain()
    }

    internal suspend fun changed(
        carId: String,
        answer: CarOfTheService,
    ) {
        // An answer that was asked for before the change is out of date
        readingCar?.cancel()
        reading?.cancel()
        acceptCar(carId, answer)
        readAgain()
    }

    /** It gets its old place in the list, which only the service knows. */
    internal fun broughtBack(carId: String) {
        reading?.cancel()
        onOpen(carId) { it.copy(archivedAt = null) }
        removeArchived(carId)
        readCar(carId)
        readAgain()
    }

    /** Somebody archived the car somewhere else. When that was comes with the next reading. */
    internal suspend fun archivedMeanwhile(carId: String) {
        onOpen(carId) { it.copy(archivedAt = clock.millis()) }
        remove(carId)
    }

    /** Nothing of the car stays on the phone, and the page says that it does not exist, also after a 403. */
    internal suspend fun gone(
        carId: String,
        problem: ApiProblem,
    ) {
        readingCar?.takeIf { it != currentCoroutineContext()[Job] }?.cancel()
        onOpen(carId) { OpenCar(carId, reading = false, problem = ApiProblem(NO_CAR, problem.number), gone = true) }
        removeArchived(carId)
        remove(carId)
    }

    /** Reads the first page of the archived cars. What was shown stays until the answer is there. */
    fun readArchived() {
        readingArchived?.cancel()
        shownArchived.update { it?.copy(reading = true, readingMore = false, moreProblem = null) ?: Home() }
        readingArchived =
            scope.launch {
                val page = tried { pageOf(after = null, PAGE, archived = true) }
                shownArchived.update { before ->
                    page.fold(
                        { (cars, next) -> Home(cars = Part(cars, clock.millis()), nextAfter = next, reading = false) },
                        { before?.copy(cars = before.cars.copy(problem = it as ApiProblem), reading = false) },
                    )
                }
            }
    }

    /** As [readMore]. */
    fun readMoreArchived(again: Boolean = false) {
        val before = shownArchived.value ?: return
        val after = before.nextAfter ?: return
        if (before.reading || before.readingMore || (before.moreProblem != null && !again)) return
        shownArchived.value = before.copy(readingMore = true, moreProblem = null)
        readingArchived =
            scope.launch {
                val page = tried { pageOf(after, PAGE, archived = true) }
                shownArchived.value =
                    page.fold(
                        { (found, next) ->
                            val all = (before.cars.all.orEmpty() + found).distinctBy { it.carId }
                            before.copy(cars = before.cars.copy(all = all), nextAfter = next)
                        },
                        { before.copy(moreProblem = it as ApiProblem) },
                    )
            }
    }

    /** Changes the page only while it still shows this car. */
    private fun onOpen(
        carId: String,
        change: (OpenCar) -> OpenCar,
    ) = shownCar.update { if (it?.carId == carId) change(it) else it }

    private suspend fun acceptCar(
        carId: String,
        answer: CarOfTheService,
    ) {
        val place =
            shownHome.value
                ?.cars
                ?.all
                ?.find { it.carId == carId }
                ?.place
        val car = answer.kept(place)
        val archivedAt = answer.archivedAt?.toInstant()?.toEpochMilli()
        onOpen(carId) { OpenCar(carId, car, archivedAt, reading = false, said = answer) }
        if (archivedAt != null) {
            remove(carId)
        } else {
            shownHome.update { home ->
                home?.copy(cars = home.cars.copy(all = home.cars.all?.map { if (it.carId == carId) car else it }))
            }
            kept.use { putCars(listOf(car)) }
        }
    }

    private fun removeArchived(carId: String) =
        shownArchived.update { it?.copy(cars = it.cars.copy(all = it.cars.all?.filter { car -> car.carId != carId })) }

    private suspend fun remove(carId: String) {
        shownHome.update { home ->
            home?.copy(
                cars = home.cars.copy(all = home.cars.all?.filter { it.carId != carId }),
                papers = home.papers.copy(all = home.papers.all?.filter { it.carId != carId }),
            )
        }
        kept.use { forgetCar(carId) }
    }

    private suspend fun homeOf(tables: GarageTables): Home {
        val cars = tables.reading(Reading.CARS)
        val papers = tables.reading(Reading.PAPERS)
        return Home(
            papers = Part(papers?.let { tables.papers() }, papers?.readAt),
            cars = Part(cars?.let { tables.cars() }, cars?.readAt),
            nextAfter = cars?.nextAfter,
        )
    }

    private suspend fun accept(
        cars: Result<Pair<List<Car>, Long?>>,
        deadlines: Result<Deadlines>,
    ) {
        val readAt = clock.millis()
        val papers = deadlines.map(::papersOf)
        kept.use {
            cars.onSuccess { (all, next) -> replaceCars(all, Reading(Reading.CARS, readAt, next)) }
            deadlines.onSuccess { said ->
                replacePapers(papersOf(said), Reading(Reading.PAPERS, readAt), said.cars.map { it.carId.toString() })
            }
        }
        val before = shownHome.value ?: Home()
        shownHome.value =
            Home(
                papers = papers.fold({ Part(it, readAt) }, { before.papers.copy(problem = it as ApiProblem) }),
                cars = cars.fold({ Part(it.first, readAt) }, { before.cars.copy(problem = it as ApiProblem) }),
                nextAfter = cars.fold({ it.second }, { before.nextAfter }),
                reading = false,
            )
    }

    /** As many as were shown, so that nobody who scrolled far loses their place. */
    private suspend fun firstCars(atLeast: Int): Pair<List<Car>, Long?> {
        val found = LinkedHashMap<String, Car>()
        var next: Long? = null
        do {
            val (cars, after) = pageOf(next, (atLeast - found.size).coerceIn(PAGE, LARGEST_PAGE))
            cars.associateByTo(found) { it.carId }
            next = after
        } while (next != null && found.size < atLeast)
        return found.values.mapIndexed { i, car -> car.copy(place = i) } to next
    }

    private suspend fun pageOf(
        after: Long?,
        size: Int,
        archived: Boolean = false,
    ): Pair<List<Car>, Long?> {
        val page = ask().ask(::CarsApi) { listCars(archived = archived, after = after, size = size) }
        return page.cars.map { it.kept(place = null) } to page.nextAfter
    }

    private fun CarOfTheService.kept(place: Int?) =
        Car(carId.toString(), name, plate, make, model, year, fuel?.value, readAt = clock.millis(), place = place)

    private fun papersOf(deadlines: Deadlines) =
        deadlines.papers.mapIndexed { i, paper ->
            Paper(
                paper.paperId.toString(),
                paper.carId.toString(),
                paper.carName,
                paper.kind.value,
                paper.dueOn.toEpochDay(),
                i,
                payment = paper.reason == DeadlineReason.PAYMENT,
            )
        }

    private fun ask() = service ?: calls().also { service = it }

    private suspend fun <T> tried(call: suspend () -> T): Result<T> =
        try {
            Result.success(call())
        } catch (e: ApiProblem) {
            Result.failure(e)
        }

    /** Nothing of the person stays, and no answer for them arrives any more. */
    private fun forget() {
        listOf(reading, readingMore, readingCar, readingArchived).forEach { it?.cancel() }
        ownedScope.cancel()
        ownedScope = newScope()
        owned.clear()
        session = UUID.randomUUID().toString()
        reading = null
        service = null
        askedAt = null
        shownHome.value = null
        shownCar.value = null
        shownArchived.value = null
    }

    private fun newScope() = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
}
