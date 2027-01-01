package com.volan.app.garage

import android.os.SystemClock
import com.volan.app.api.ApiProblem
import com.volan.app.api.Calls
import com.volan.app.api.tried
import com.volan.app.generated.garage.v1.apis.CarsApi
import com.volan.app.generated.garage.v1.apis.DeadlinesApi
import com.volan.app.generated.garage.v1.models.DeadlineReason
import com.volan.app.generated.garage.v1.models.Deadlines
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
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
internal val OLD = Duration.ofMinutes(5)

internal const val NO_CAR = "CAR_NOT_FOUND"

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
 * @param gone the service said that there is no such car
 */
data class OpenCar(
    val carId: String,
    val car: Car? = null,
    val archivedAt: Long? = null,
    val reading: Boolean = true,
    val problem: ApiProblem? = null,
    val gone: Boolean = false,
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
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val shownHome = MutableStateFlow<Home?>(null)
    private val shownCar = MutableStateFlow<OpenCar?>(null)
    private var service: Calls? = null
    private var askedAt: Duration? = null
    private var reading: Job? = null
    private var readingMore: Job? = null
    private var readingCar: Job? = null

    /** Null until it is known what the phone kept, which takes a moment. */
    val home = shownHome.asStateFlow()
    val car = shownCar.asStateFlow()

    init {
        kept.onForget(::forget)
    }

    /** The page came to the screen. What was read a moment ago is not read again. */
    fun seen() {
        val asked = askedAt
        if (asked == null || now() - asked >= OLD) {
            readAgain()
            readCarAgain()
        }
    }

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

    /** Another page heard from the service that the person has no such car. */
    fun gone(carId: String) {
        if (shownCar.value?.carId == carId) readingCar?.cancel()
        onOpen(carId) { OpenCar(carId, reading = false, problem = ApiProblem(NO_CAR), gone = true) }
        scope.launch { remove(carId) }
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
                        val gone = problem.code == NO_CAR
                        onOpen(carId) { it.copy(car = it.car.takeUnless { gone }, reading = false, problem = problem, gone = gone) }
                        if (gone) remove(carId)
                    }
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
        onOpen(carId) { OpenCar(carId, car, archivedAt, reading = false) }
        if (archivedAt != null) {
            remove(carId)
        } else {
            shownHome.update { home ->
                home?.copy(cars = home.cars.copy(all = home.cars.all?.map { if (it.carId == carId) car else it }))
            }
            kept.use { putCars(listOf(car)) }
        }
    }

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
    ): Pair<List<Car>, Long?> {
        val page = ask().ask(::CarsApi) { listCars(archived = false, after = after, size = size) }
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

    /** Nothing of the person stays, and no answer for them arrives any more. */
    private fun forget() {
        listOf(reading, readingMore, readingCar).forEach { it?.cancel() }
        reading = null
        service = null
        askedAt = null
        shownHome.value = null
        shownCar.value = null
    }
}
