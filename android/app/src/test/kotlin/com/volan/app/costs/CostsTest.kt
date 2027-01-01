package com.volan.app.costs

import android.content.Context
import com.volan.app.api.OwnCode
import com.volan.app.garage.KeptGarage
import com.volan.app.garage.PlayedGarage
import com.volan.app.garage.PlayedGarage.Companion.idOf
import com.volan.app.garage.PlayedGarage.Companion.waitForHome
import com.volan.app.garage.PlayedGarage.PlayedCar
import com.volan.app.signin.PlayedVolan.Companion.letAnswersArrive
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.Duration
import java.time.LocalDate
import java.util.concurrent.CountDownLatch

/** Reading the costs with the real tables and a played service. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
class CostsTest {
    @get:Rule
    val service = PlayedGarage()

    private val context: Context get() = RuntimeEnvironment.getApplication()
    private val car = idOf(1)
    private val gone = mutableListOf<String>()

    /** Another sum for every time, and parts that do not add up to it: whoever adds them up gets another number. */
    @Before
    fun playTheCosts() {
        service.cars = listOf(PlayedCar(1, "Family car"), PlayedCar(2, "Old van"))
        service.costs = { from, to ->
            """{"from":"$from","to":"$to","totalCents":${sumOf(from)},"byKind":[{"kind":"REPAIR","totalCents":700},""" +
                """{"kind":"WINGS","totalCents":30}],"byMonth":[{"month":"2026-10","totalCents":0},""" +
                """{"month":"2026-11","totalCents":5},{"month":"2026-12","totalCents":0}],"kilometres":8000,"centsPer100Km":1586}"""
        }
    }

    @Test
    fun eachChoiceAsksForItsDaysAndShowsTheAmountsOfTheService() {
        val costs = costs()
        for ((time, days) in DAYS) {
            costs.open(car, time)
            val said = costs.waitForAnswer().said!!
            assertTrue("$time asks for $days", service.asked.last().endsWith("/$car/costs?$days"))
            assertEquals(sumOf(days.substring(5, 15)), said.totalCents)
            assertEquals(1586L, said.centsPer100Km)
            assertEquals(8000, said.kilometres)
            assertEquals(listOf(Cost("REPAIR", 700), Cost("unknown_default_open_api", 30)), said.kinds)
        }
    }

    @Test
    fun onlyEverythingBeginsWithTheFirstMonthThatCostSomething() {
        val costs = costs()
        costs.open(car, Time.THIS_YEAR)
        assertEquals(listOf("2026-10", "2026-11", "2026-12"), costs.months())
        costs.open(car, Time.EVERYTHING)
        assertEquals(listOf("2026-11", "2026-12"), costs.months())
    }

    @Test
    fun withoutAConnectionEachOfTheFourTimesIsShownAsItWasReadLast() {
        val first = costs()
        val read =
            Time.entries.associateWith { time ->
                first.open(car, time)
                first.waitForAnswer().said
            }
        val readAt = service.time.toEpochMilli()
        letAnswersArrive() // the last one is written

        service.switchOff()
        service.time += Duration.ofDays(3)
        val later = costs()
        for (time in Time.entries) {
            later.open(car, time)
            val shown = later.waitForAnswer()
            assertEquals(read[time], shown.said)
            assertEquals(readAt, shown.said!!.readAt)
            assertEquals(OwnCode.NO_CONNECTION, shown.problem?.code)
        }
    }

    @Test
    fun withNothingKeptAFailureIsNotNothingPaid() {
        service.failing["costs"] = 500
        val costs = costs()
        costs.open(car, Time.MONTHS)
        val shown = costs.waitForAnswer()
        assertNull(shown.said)
        assertEquals("UNEXPECTED", shown.problem?.code)
        assertFalse(shown.gone)
        service.failing.clear()
        costs.readAgain()
        assertEquals(sumOf("2026-01-01"), costs.waitForAnswer().said?.totalCents)
        assertNull(costs.shown.value!!.problem)
    }

    @Test
    fun aLateAnswerForTheTimeBeforeDoesNotReplaceTheShownOne() {
        val late = CountDownLatch(1)
        service.held["from=2025-01-01"] = late
        val costs = costs()
        costs.open(car, Time.LAST_YEAR)
        waitUntil("last year is asked for") { service.asked.any { "from=2025-01-01" in it } }
        costs.open(car, Time.EVERYTHING)
        costs.waitForAnswer()
        late.countDown()
        letAnswersArrive()
        val shown = costs.shown.value!!
        assertEquals(Time.EVERYTHING, shown.time)
        assertEquals(sumOf("1977-01-01"), shown.said?.totalCents)
    }

    @Test
    fun anotherTimeShowsItsKeptAnswerAtOnceAndNeverTheNumbersOfTheOneBefore() {
        val costs = costs()
        costs.open(car, Time.MONTHS)
        costs.waitForAnswer()
        costs.open(car, Time.LAST_YEAR)
        assertNull("Nothing is known yet", costs.shown.value!!.said)
        costs.waitForAnswer()
        costs.open(car, Time.MONTHS)
        assertEquals(
            sumOf("2026-01-01"),
            costs.shown.value!!
                .said
                ?.totalCents,
        )
        assertTrue(costs.shown.value!!.reading)
    }

    @Test
    fun aCarThatIsNotTheirsLeavesThePhoneWithAllItsCosts() {
        for ((what, refuse) in mapOf<String, () -> Unit>(
            "404" to { service.cars = service.cars.filter { it.number != 1 } },
            "403" to { service.failing["costs"] = 403 },
        )) {
            playTheCosts()
            service.failing.clear()
            val kept = KeptGarage(context)
            val garage = service.garage(kept).apply { seen() }
            garage.waitForHome()
            val costs = service.costs(kept, garage::gone)
            for (time in listOf(Time.THIS_YEAR, Time.MONTHS)) {
                costs.open(car, time)
                costs.waitForAnswer()
            }
            garage.open(car)
            refuse()
            costs.readAgain()
            val shown = costs.waitForAnswer()
            assertTrue(what, shown.gone)
            assertNull(what, shown.said)
            assertTrue(what, garage.car.value!!.gone)
            assertNull(what, garage.car.value!!.car)
            assertEquals(
                what,
                listOf("Old van"),
                garage.home.value!!
                    .cars.all!!
                    .map { it.name },
            )
            letAnswersArrive()
            assertNull(what, inTheFile { car(idOf(1)) })
            assertEquals(what, emptyMap<Time, CostsOfTime>(), inTheFile { costsOf(idOf(1)) })
            assertEquals(what, emptyList<CostRow>(), inTheFile { costRows(idOf(1)) })
        }
    }

    @Test
    fun theCostsOfACarThatLeftTheListLeaveThePhoneWithIt() {
        val kept = KeptGarage(context)
        val garage = service.garage(kept).apply { seen() }
        garage.waitForHome()
        val costs = service.costs(kept)
        for (number in 1..2) {
            costs.open(idOf(number), Time.MONTHS)
            costs.waitForAnswer()
        }
        letAnswersArrive()
        service.cars = service.cars.filter { it.number != 1 }
        garage.readAgain()
        garage.waitForHome()
        assertEquals(emptyMap<Time, CostsOfTime>(), inTheFile { costsOf(idOf(1)) })
        assertEquals(emptyList<CostRow>(), inTheFile { costRows(idOf(1)) })
        assertEquals(setOf(Time.MONTHS), inTheFile { costsOf(idOf(2)) }?.keys)
    }

    @Test
    fun afterSigningOutNothingIsLeftAndALateAnswerIsNotKept() {
        val kept = KeptGarage(context)
        service.garage(kept) // both are told
        val costs = service.costs(kept)
        costs.open(car, Time.MONTHS)
        costs.waitForAnswer()
        val late = CountDownLatch(1)
        service.held["costs"] = late
        service.asked.clear()
        costs.readAgain()
        waitUntil("asked") { service.asked.size == 1 }
        kept.forget()
        late.countDown()
        letAnswersArrive()
        assertNull(costs.shown.value)
        assertEquals(emptyList<String>(), context.databaseList().toList())
    }

    @Test
    fun comingBackReadsAgainOnlyAfterAWhile() {
        val costs = costs()
        costs.seen() // no page with costs is open
        costs.open(car, Time.MONTHS)
        costs.open(car, Time.MONTHS) // the phone was turned
        costs.waitForAnswer()
        costs.seen()
        assertFalse(costs.shown.value!!.reading)
        service.sinceStart += Duration.ofMinutes(5)
        costs.seen()
        assertTrue(costs.shown.value!!.reading)
        costs.waitForAnswer()
        assertEquals(2, service.asked.size)
    }

    @Test
    fun theLastDayIsTheOneOfTheAnswer() {
        val costs = costs()
        costs.open(car, Time.LAST_YEAR)
        assertEquals(LocalDate.of(2025, 12, 31).toEpochDay(), costs.waitForAnswer().said!!.until)
    }

    /** A new start of the app: only the file is the same. */
    private fun costs() = service.costs(KeptGarage(context)) { gone += it }

    private fun Costs.months() = waitForAnswer().said!!.months.map { it.name }

    private fun <T> inTheFile(read: suspend com.volan.app.garage.GarageTables.() -> T): T? {
        val answer = CoroutineScope(Dispatchers.Main.immediate).async { KeptGarage(context).use(read) }
        waitUntil("the file is read") { answer.isCompleted }
        return answer.getCompleted()
    }

    companion object {
        /** The played clock says 31 December 2026. */
        private val DAYS =
            mapOf(
                Time.MONTHS to "from=2026-01-01&to=2026-12-31",
                Time.THIS_YEAR to "from=2026-01-01&to=2026-12-31",
                Time.LAST_YEAR to "from=2025-01-01&to=2025-12-31",
                Time.EVERYTHING to "from=1977-01-01&to=2026-12-31",
            )

        private fun sumOf(from: String) = from.filter(Char::isDigit).toLong()

        private fun Costs.waitForAnswer(): OpenCosts {
            waitUntil("the costs are read") { shown.value?.reading == false }
            return shown.value!!
        }
    }
}
