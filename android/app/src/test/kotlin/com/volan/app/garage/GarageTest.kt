package com.volan.app.garage

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import androidx.room3.Room
import androidx.sqlite.driver.AndroidSQLiteDriver
import com.volan.app.api.OwnCode
import com.volan.app.garage.PlayedGarage.Companion.idOf
import com.volan.app.garage.PlayedGarage.Companion.waitForCar
import com.volan.app.garage.PlayedGarage.Companion.waitForHome
import com.volan.app.garage.PlayedGarage.PlayedCar
import com.volan.app.garage.PlayedGarage.PlayedPaper
import com.volan.app.signin.PlayedVolan.Companion.letAnswersArrive
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.Duration
import java.time.LocalDate
import java.util.concurrent.CountDownLatch

/** Reading with the real tables, in memory or in the file of the app, and a played service. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
class GarageTest {
    @get:Rule
    val service = PlayedGarage()

    private val context: Context get() = RuntimeEnvironment.getApplication()
    private val family = PlayedCar(1, "Family car", ""","plate":"TEST 045","make":"Toyota","year":2015,"fuel":"PETROL"""")
    private val van = PlayedCar(2, "Old van")

    @Test
    fun withoutAConnectionTheNextStartShowsWhatWasReadLastAndWhen() {
        service.cars = listOf(van, family)
        service.papers = listOf(PlayedPaper(family, "TAX", LocalDate.of(2027, 1, 2)))
        val first = started().waitForHome()
        val readAt = service.time.toEpochMilli()

        service.switchOff()
        service.time += Duration.ofDays(3)
        val later = started()
        waitUntil("the kept data is there") { later.home.value != null }
        assertEquals("Shown before the service answered", listOf("Old van", "Family car"), later.names())
        val home = later.waitForHome()
        assertEquals(first.cars.all, home.cars.all)
        assertEquals(first.papers.all, home.papers.all)
        assertEquals(listOf(readAt, readAt), listOf(home.cars.readAt, home.papers.readAt))
        assertEquals(listOf(OwnCode.NO_CONNECTION, OwnCode.NO_CONNECTION), listOf(home.cars.problem?.code, home.papers.problem?.code))
    }

    @Test
    fun aPaperWithTwoDaysLeftHasEndedYesterdayThreeDaysLater() {
        service.papers = listOf(PlayedPaper(family, "TAX", LocalDate.of(2027, 1, 2)))
        started().waitForHome()
        val days = Days(service.clock)
        service.switchOff()
        val paper =
            started()
                .waitForHome()
                .papers.all!!
                .single()
        assertEquals(2, paper.daysLeft(days.today()))
        service.time += Duration.ofDays(3)
        assertEquals(-1, paper.daysLeft(days.today()))
    }

    @Test
    fun aPaperWithAPartThatIsNotPaidIsKeptTwice() {
        val part = LocalDate.of(2027, 1, 2)
        val end = LocalDate.of(2027, 3, 31)
        service.papers = listOf(PlayedPaper(family, "INSURANCE", end, parts = listOf(part)))
        started().waitForHome()
        service.switchOff()
        val kept = started().waitForHome().papers.all!!
        assertEquals(listOf(part to true, end to false), kept.map { it.lastDay to it.payment })
        assertEquals(1, kept.map { it.paperId }.toSet().size)
    }

    @Test
    fun withoutKeptDataAFailureIsNotAnEmptyList() {
        service.switchOff()
        val home = started().waitForHome()
        assertNull(home.cars.all)
        assertNull(home.papers.all)
        assertNotNull(home.cars.problem)
    }

    @Test
    fun noCarsIsKnownOnlyAfterTheServiceSaidSoAndStaysKnown() {
        assertEquals(emptyList<Car>(), started().waitForHome().cars.all)
        service.switchOff()
        assertEquals(emptyList<Car>(), started().waitForHome().cars.all)
    }

    @Test
    fun aCarThatIsGoneDisappearsFromThePhoneAfterTheNextReading() {
        service.cars = listOf(van, family)
        service.papers = listOf(PlayedPaper(van, "TAX", LocalDate.of(2027, 1, 2)))
        val garage = started()
        garage.waitForHome()
        service.cars = listOf(family)
        service.papers = emptyList()
        garage.readAgain()
        assertEquals(
            listOf("Family car"),
            garage
                .waitForHome()
                .cars.all!!
                .map { it.name },
        )
        assertNull(inTheFile { car(idOf(2)) })
        assertEquals(emptyList<Paper>(), inTheFile { papers() })
    }

    @Test
    fun aCarOpenedFromAPaperIsKeptUntilItIsGone() {
        service.cars = List(25) { PlayedCar(100 + it) } + van
        val garage = started()
        garage.waitForHome()
        garage.open(idOf(2))
        assertEquals("Old van", garage.waitForCar().car?.name)
        garage.readAgain()
        garage.waitForHome()
        assertNotNull(inTheFile { car(idOf(2)) })
        service.cars -= van
        garage.readAgain()
        garage.waitForHome()
        assertNull(inTheFile { car(idOf(2)) })
    }

    @Test
    fun onlyOneOfTheTwoAnswersMayFail() {
        service.cars = listOf(family)
        service.failing["deadlines"] = 500
        val home = started().waitForHome()
        assertEquals("UNEXPECTED", home.papers.problem?.code)
        assertNull(home.papers.all)
        assertEquals(1, home.cars.all?.size)
        assertNull(home.cars.problem)
    }

    @Test
    fun moreCarsAreReadPageByPageAndReadingAgainKeepsThemAll() {
        service.cars = List(200) { PlayedCar(100 + it) }
        val garage = started()
        assertEquals(
            20,
            garage
                .waitForHome()
                .cars.all
                ?.size,
        )
        for (size in listOf(40, 60)) {
            garage.readMore()
            garage.readMore() // on scrolling it is asked for more than once
            waitUntil("$size cars") {
                garage.home.value
                    ?.cars
                    ?.all
                    ?.size == size
            }
        }
        assertEquals(service.cars.take(60).map { it.name }, garage.names())
        service.asked.clear()
        garage.readAgain()
        assertEquals(
            60,
            garage
                .waitForHome()
                .cars.all
                ?.size,
        )
        assertEquals("One question for the cars", 1, service.asked.count { "/cars" in it })
        service.switchOff()
        assertEquals(
            60,
            started()
                .waitForHome()
                .cars.all
                ?.size,
        )
    }

    @Test
    fun aFailedNextPageKeepsTheCarsAndWaitsForThePerson() {
        service.cars = List(30) { PlayedCar(100 + it) }
        val garage = started()
        garage.waitForHome()
        service.failing["after=20"] = 503
        garage.readMore()
        waitUntil("the problem is there") { garage.home.value?.moreProblem != null }
        assertEquals(20, garage.names().size)
        service.failing.clear()
        garage.readMore()
        assertFalse("It was asked again by itself", garage.home.value!!.readingMore)
        garage.readMore(again = true)
        waitUntil("all are there") { garage.names().size == 30 }
        assertNull(garage.home.value!!.nextAfter)
    }

    @Test
    fun aLateAnswerForTheCarBeforeDoesNotReplaceTheShownOne() {
        service.cars = listOf(van, family)
        val garage = started()
        garage.waitForHome()
        val late = CountDownLatch(1)
        service.held[idOf(2)] = late
        garage.open(idOf(2))
        waitUntil("the van is asked for") { service.asked.any { idOf(2) in it } }
        garage.open(idOf(1))
        assertEquals("Family car", garage.waitForCar().car?.name)
        late.countDown()
        letAnswersArrive()
        assertEquals(
            "Family car",
            garage.car.value
                ?.car
                ?.name,
        )
    }

    @Test
    fun aCarIsShownFromThePhoneAndSaysWhyItIsNotNewer() {
        service.cars = listOf(family)
        val garage = started()
        garage.waitForHome()
        service.switchOff()
        garage.open(idOf(1))
        assertEquals(
            "At once, from the list",
            "TEST 045",
            garage.car.value
                ?.car
                ?.plate,
        )
        val shown = garage.waitForCar()
        assertEquals(OwnCode.NO_CONNECTION, shown.problem?.code)
        assertEquals(service.time.toEpochMilli(), shown.car?.readAt)
    }

    @Test
    fun aCarThatDoesNotExistAnyMoreIsRemovedEverywhere() {
        service.cars = listOf(van, family)
        service.papers = listOf(PlayedPaper(van, "TAX", LocalDate.of(2027, 1, 2)))
        val garage = started()
        garage.waitForHome()
        service.cars = listOf(family)
        garage.open(idOf(2))
        val shown = garage.waitForCar()
        assertTrue(shown.gone)
        assertNull(shown.car)
        assertEquals(listOf("Family car"), garage.names())
        assertEquals(
            emptyList<Paper>(),
            garage.home.value!!
                .papers.all,
        )
        waitUntil("the file is written") { inTheFile { car(idOf(2)) } == null }
    }

    @Test
    fun anArchivedCarSaysSoAndLeavesTheList() {
        service.cars = listOf(family)
        val garage = started()
        garage.waitForHome()
        service.cars = listOf(PlayedCar(1, "Family car", ""","archivedAt":"2026-12-28T10:00:00Z""""))
        garage.open(idOf(1))
        val shown = garage.waitForCar()
        assertEquals("Family car", shown.car?.name)
        assertEquals(LocalDate.of(2026, 12, 28), dayOf(java.time.Instant.ofEpochMilli(shown.archivedAt!!)))
        assertEquals(emptyList<String>(), garage.names())
    }

    @Test
    fun comingBackReadsAgainOnlyAfterAWhile() {
        val garage = started()
        garage.waitForHome()
        service.asked.clear()
        garage.seen()
        assertFalse(garage.home.value!!.reading)
        service.sinceStart += Duration.ofMinutes(5)
        garage.seen()
        assertTrue(garage.home.value!!.reading)
        garage.waitForHome()
        assertEquals(2, service.asked.size)
    }

    @Test
    fun afterSigningOutNothingIsLeftAndALateAnswerIsNotKept() {
        service.cars = listOf(family)
        val kept = KeptGarage(context)
        val garage = service.garage(kept).apply { seen() }
        garage.waitForHome()
        assertTrue(context.getDatabasePath("garage").exists())
        val late = CountDownLatch(1)
        service.held["cars"] = late
        service.asked.clear()
        garage.readAgain()
        waitUntil("asked") { service.asked.size == 2 }
        kept.forget()
        late.countDown()
        letAnswersArrive()
        assertNull(garage.home.value)
        assertEquals(emptyList<String>(), context.databaseList().toList())

        // The next person, without a connection
        service.switchOff()
        garage.seen()
        val home = garage.waitForHome()
        assertNull(home.cars.all)
        assertNull(home.papers.all)
    }

    @Test
    fun aFileOfAnotherFormIsThrownAwayAndReadAgain() {
        val file = context.getDatabasePath("garage").apply { parentFile!!.mkdirs() }
        val forms =
            mapOf<String, () -> Unit>(
                "newer" to { foreign(version = 99) },
                "same number, other tables" to { foreign(version = 2) },
                "no database" to { file.writeText("This is no database. ".repeat(500)) },
            )
        service.cars = listOf(family)
        for ((what, make) in forms) {
            context.deleteDatabase("garage")
            make()
            assertEquals(
                what,
                1,
                started()
                    .waitForHome()
                    .cars.all
                    ?.size,
            )
            assertEquals(what, "Family car", inTheFile { car(idOf(1)) }?.name)
        }
    }

    @Test
    fun theTablesAlsoWorkInMemory() {
        service.cars = listOf(family)
        val kept =
            KeptGarage(context) {
                Room
                    .inMemoryDatabaseBuilder<GarageDatabase>(it)
                    .setDriver(AndroidSQLiteDriver())
                    .build()
            }
        service.garage(kept).apply { seen() }.waitForHome()
        val again = service.garage(kept)
        service.switchOff()
        again.seen()
        assertEquals(
            1,
            again
                .waitForHome()
                .cars.all
                ?.size,
        )
    }

    /** A new start of the app: only the file is the same. */
    private fun started() = service.garage(KeptGarage(context)).apply { seen() }

    private fun Garage.names() =
        home.value
            ?.cars
            ?.all
            .orEmpty()
            .map { it.name }

    private fun <T> inTheFile(read: suspend GarageTables.() -> T): T? {
        val answer = CoroutineScope(Dispatchers.Main.immediate).async { KeptGarage(context).use(read) }
        waitUntil("the file is read") { answer.isCompleted }
        return answer.getCompleted()
    }

    private fun foreign(version: Int) =
        SQLiteDatabase.openOrCreateDatabase(context.getDatabasePath("garage"), null).use {
            it.execSQL("CREATE TABLE car (something TEXT)")
            it.version = version
        }
}
