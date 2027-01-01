package com.volan.app.costs

import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import com.volan.app.PartRule
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.garage.Days
import com.volan.app.garage.GaragePages
import com.volan.app.garage.KeptGarage
import com.volan.app.garage.PlayedGarage
import com.volan.app.garage.PlayedGarage.Companion.waitForHome
import com.volan.app.garage.PlayedGarage.PlayedCar
import com.volan.app.signin.PlayedVolan.Companion.letAnswersArrive
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import com.volan.app.signin.Step
import com.volan.app.theme.AppTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.Instant
import java.time.LocalDate
import java.util.concurrent.CountDownLatch

private const val NO_CONNECTION = "The server does not answer. Check your connection and try again."

/** What a person sees, hears and does on the page with the costs; how it looks is in the pictures. */
@RunWith(RobolectricTestRunner::class)
class CostsPageTest {
    @get:Rule(order = 0)
    val service = PlayedGarage()

    @get:Rule(order = 1)
    val page =
        PartRule {
            RuntimeEnvironment.setQualifiers("+w390dp-h2400dp")
            java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Europe/Sofia"))
        }

    private val compose get() = page.compose
    private val done = mutableListOf<String>()
    private val actions = CostsActions({ done += it.name }, { done += "again" }, { done += "back" })
    private val problem = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)

    @Test
    fun theAmountsAreThoseOfTheServiceAlsoWhenTheyDoNotAddUp() {
        show(OpenCosts("1", Time.MONTHS, SAID, reading = false))
        compose.onNodeWithContentDescription("€1,269.00").assertIsDisplayed()
        for (text in listOf(
            "What the car costs",
            "Family car",
            "in the last 12 months",
            "€15.86 for each 100 kilometres",
            "Over 8,000 km",
            "Most: €640.00 in March 2026",
        )) {
            sees(text)
        }
        row("Repair", "€640.00")
        row("Fuel", "€10.01")
        row("Other costs", "€0.07")
    }

    @Test
    fun aScreenReaderHearsEveryMonthWithItsAmountTheNewestFirst() {
        show(OpenCosts("1", Time.MONTHS, SAID, reading = false))
        row("March 2026", "€640.00")
        row("April 2026", "€0.00")
        row("January 2027", "€0.00")
        val months = listOf("January 2027", "November 2026", "April 2026", "March 2026", "February 2026").map(::top)
        assertEquals(months.sorted(), months)
    }

    @Test
    fun aMonthWithoutCostsHasItsPlaceAmongTheBars() {
        page.show { Bars(SAID.months) }
        assertEquals(listOf(1, 9), barsIn(12))
    }

    @Test
    fun aMonthThatCostAlmostNothingIsStillSeen() {
        page.show { Bars(listOf(Cost("2026-01", 1_000_000), Cost("2026-02", 0), Cost("2026-03", 1))) }
        assertEquals(listOf(0, 2), barsIn(3))
    }

    @Test
    fun withoutKilometresThePageSaysThatTwoReadingsAreNeeded() {
        val shown = mutableStateOf(OpenCosts("1", Time.MONTHS, SAID.copy(kilometres = null, centsPer100Km = null), reading = false))
        val archivedAt = mutableStateOf<Long?>(null)
        page.show { CostsPage("Family car", archivedAt.value, shown.value, actions) }
        sees(
            "The cost for 100 kilometres needs two different readings of the kilometres in this time. " +
                "Note them in the browser, with a fill or an expense.",
        )
        compose.onNodeWithText("for each 100 kilometres", substring = true).assertDoesNotExist()
        compose.onNodeWithText("Over", substring = true).assertDoesNotExist()
        archivedAt.value = READ
        sees("The cost for 100 kilometres is not known: there are no two different readings of the kilometres in this time.")
        sees("Archived on 28 December 2026")
    }

    @Test
    fun theYearIsTheOneOfTheAnswer() {
        val shown = mutableStateOf(OpenCosts("1", Time.THIS_YEAR, SAID.copy(until = LAST_DAY_OF_2026), reading = false))
        page.show { CostsPage("Family car", null, shown.value, actions) }
        sees("in 2026")
        shown.value = shown.value.copy(time = Time.EVERYTHING)
        sees("in all")
    }

    @Test
    fun loadingFailedAndNothingPaidAreThreeStates() {
        val shown = mutableStateOf(OpenCosts("1", Time.MONTHS))
        val archivedAt = mutableStateOf<Long?>(null)
        page.show { CostsPage("Family car", archivedAt.value, shown.value, actions) }
        sees("Loading the costs")
        shown.value = OpenCosts("1", Time.MONTHS, reading = false, problem = problem)
        sees("The costs of this time could not be read, and nothing is kept on this phone yet.")
        sees(NO_CONNECTION)
        compose.onNodeWithText("Nothing was paid", substring = true).assertDoesNotExist()
        compose.onNodeWithText("Try again").performClick()
        assertEquals(listOf("again"), done)

        val none = CostsOfTime(READ, LAST_DAY_OF_2026, 0, emptyList(), listOf(Cost("2026-12", 0)))
        shown.value = OpenCosts("1", Time.MONTHS, none, reading = false)
        sees("Nothing was paid in this time. Choose another time, or note a fill or an expense in the browser.")
        compose.onNodeWithText("By month").assertDoesNotExist()
        shown.value = OpenCosts("1", Time.EVERYTHING, none.copy(months = emptyList()), reading = false)
        sees("Nothing was paid yet. Note a fill or an expense in the browser, or add a paper with its price.")
        archivedAt.value = READ
        sees("This car has no costs in this time.")
    }

    @Test
    fun withOldDataThePageSaysHowOldItIsAndWhy() {
        show(OpenCosts("1", Time.MONTHS, SAID, reading = false, problem = problem))
        sees("Last read on 28 December 2026 at 18:40")
        sees(NO_CONNECTION)
        compose.onNodeWithContentDescription("€1,269.00").assertIsDisplayed()
    }

    @Test
    fun aCarThatIsGoneShowsNothingButThat() {
        show(OpenCosts("1", Time.MONTHS, reading = false, gone = true))
        sees("This car does not exist.")
        for (text in listOf("Family car", "Try again", "Last 12 months", "Loading the costs")) {
            compose.onNodeWithText(text).assertDoesNotExist()
        }
    }

    @Test
    fun everyControlHasANameAndIsHighEnough() {
        show(OpenCosts("1", Time.LAST_YEAR, SAID, reading = false, problem = problem))
        val times = listOf("Last 12 months", "This year", "Last year", "Everything")
        assertEquals(listOf("Back") + times + "Try again", page.checkControls())
        for (time in times) {
            val choice = compose.onNodeWithText(time).assert(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.RadioButton))
            if (time == "Last year") choice.assertIsSelected() else choice.assertIsNotSelected()
            choice.performClick()
        }
        compose.onNodeWithContentDescription("Which time is shown").assertExists()
        assertEquals(Time.entries.map { it.name }, done)
    }

    @Test
    fun fromTheCarToItsCostsAndBackAlsoAfterTurningThePhone() {
        play()
        val turned = StateRestorationTester(compose)
        val kept = KeptGarage(RuntimeEnvironment.getApplication())
        val garage = service.garage(kept)
        val costs = service.costs(kept, garage::gone)
        turned.setContent { AppTheme { GaragePages(Step.SignedIn("Anna"), garage, costs, Days(service.clock)) {} } }
        garage.waitForHome()
        compose.onNodeWithText("Family car").performClick()
        compose.onNodeWithText("What the car costs").performClick()
        waitForSum("€20,260.10")
        sees("Family car")

        val late = CountDownLatch(1)
        service.held["from=2025-01-01"] = late
        compose.onNodeWithText("Last year").performClick()
        sees("Loading the costs")
        compose.onNodeWithContentDescription("€20,260.10").assertDoesNotExist()
        compose.onNodeWithText("Everything").performClick()
        waitForSum("€19,770.10")
        late.countDown()
        letAnswersArrive()
        compose.onNodeWithContentDescription("€19,770.10").assertExists()
        sees("in all")

        val asked = service.asked.size
        turned.emulateSavedInstanceStateRestore()
        compose.onNodeWithContentDescription("€19,770.10").assertExists()
        compose.onNodeWithText("Everything").assertIsSelected()
        assertEquals("Turning reads nothing again", asked, service.asked.size)

        compose.onNodeWithContentDescription("Back").performClick()
        sees("Number plate")
        compose.onNodeWithContentDescription("Back").performClick()
        sees("What ends next")
    }

    @Test
    fun aCarOfSomebodyElseSaysThatItDoesNotExistAndBackLeadsToTheFirstPage() {
        play()
        val kept = KeptGarage(RuntimeEnvironment.getApplication())
        val garage = service.garage(kept)
        val costs = service.costs(kept, garage::gone)
        page.show { GaragePages(Step.SignedIn("Anna"), garage, costs, Days(service.clock)) {} }
        garage.waitForHome()
        compose.onNodeWithText("Family car").performClick()
        service.failing["costs"] = 403
        compose.onNodeWithText("What the car costs").performClick()
        waitUntil("the refusal is there") {
            compose.waitForIdle()
            costs.shown.value?.gone == true
        }
        sees("This car does not exist.")
        compose.onNodeWithText("Family car").assertDoesNotExist()
        compose.onNodeWithContentDescription("Back").performClick()
        sees("What ends next")
        compose.onNodeWithText("Family car").assertDoesNotExist()
    }

    /** Each time has its own sum: the first day asked for, as a number. */
    private fun play() {
        service.cars = listOf(PlayedCar(1, "Family car", ""","plate":"TEST 045""""), PlayedCar(2, "Old van"))
        service.costs = { from, to ->
            """{"from":"$from","to":"$to","totalCents":${from.filter(Char::isDigit).dropLast(1)},"byKind":[],""" +
                """"byMonth":[{"month":"2026-12","totalCents":5}]}"""
        }
    }

    private fun waitForSum(sum: String) {
        waitUntil("$sum is there") {
            compose.waitForIdle()
            compose.onAllNodes(hasContentDescription(sum)).fetchSemanticsNodes().isNotEmpty()
        }
    }

    private fun show(shown: OpenCosts) = page.show { CostsPage("Family car", null, shown, actions) }

    private fun sees(text: String) = compose.onNodeWithText(text, useUnmergedTree = true).assertIsDisplayed()

    /** One node with both texts is read in one go. */
    private fun row(
        name: String,
        amount: String,
    ) {
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(name))
        compose.onNode(hasText(name) and hasText(amount)).assertIsDisplayed()
    }

    private fun top(text: String) =
        compose
            .onNodeWithText(text)
            .fetchSemanticsNode()
            .positionInRoot.y

    /** The numbers of the places that have a bar, seen just above the line on which the bars stand. */
    private fun barsIn(places: Int): List<Int> {
        compose.waitForIdle()
        val picture = compose.onRoot().captureToImage().asAndroidBitmap()
        val y =
            with(compose.density) {
                com.volan.app.theme.Sizes.Chart
                    .toPx()
            }.toInt() - 2
        val empty = picture.getPixel(0, y)
        assertTrue(picture.width > 0)
        return (0 until places).filter { picture.getPixel(((it + 0.5f) * picture.width / places).toInt(), y) != empty }
    }

    private companion object {
        val READ = Instant.parse("2026-12-28T16:40:00Z").toEpochMilli()
        val LAST_DAY_OF_2026 = LocalDate.of(2026, 12, 31).toEpochDay()

        /** From February 2026 to January 2027. Kinds and months do not add up to the sum: the app must not notice it. */
        val SAID =
            CostsOfTime(
                READ,
                LocalDate.of(2027, 1, 15).toEpochDay(),
                126_900,
                listOf(Cost("REPAIR", 64_000), Cost("FUEL", 1001), Cost("unknown_default_open_api", 7)),
                List(12) { i ->
                    Cost("${java.time.YearMonth.of(2026, 2).plusMonths(i.toLong())}", mapOf(1 to 64_000L, 9 to 39_900L)[i] ?: 0)
                },
                8000,
                1586,
            )
    }
}
