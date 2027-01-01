package com.volan.app.garage

import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeDown
import com.volan.app.PartRule
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.garage.PlayedGarage.Companion.waitForHome
import com.volan.app.garage.PlayedGarage.PlayedCar
import com.volan.app.garage.PlayedGarage.PlayedPaper
import com.volan.app.signin.Doing
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import com.volan.app.signin.Step
import com.volan.app.theme.AppTheme
import com.volan.app.theme.Sizes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.Instant
import java.time.LocalDate

private const val NO_CONNECTION = "The server does not answer. Check your connection and try again."

/** What a person sees and does in each state of both pages; how it looks is in the pictures. */
@RunWith(RobolectricTestRunner::class)
class GaragePagesTest {
    @get:Rule(order = 0)
    val service = PlayedGarage()

    @get:Rule(order = 1)
    val page =
        PartRule {
            RuntimeEnvironment.setQualifiers("+w390dp-h844dp")
            java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Europe/Sofia"))
        }

    private val compose get() = page.compose
    private val done = mutableListOf<String>()
    private val actions =
        HomeActions({ done += "out" }, { done += "again" }, { done += "papers" }, { done += "more $it" }, { done += "open $it" })
    private val problem = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)
    private val family = Car("1", "Family car", "TEST 045", "Toyota", "Corolla", 2015, "PETROL", READ, 0)
    private val trailer = Car("2", "Trailer", readAt = READ, place = 1)

    @Test
    fun whatEndedComesFirstAndWhatEndsSoonHasAWord() {
        home(
            Home(
                Part(listOf(paper("TAX", 63), paper("VIGNETTE", 30), paper("INSURANCE", -3)), READ),
                Part(listOf(family), READ),
                reading = false,
            ),
        )
        for (text in listOf("3 days ago", "Insurance, Family car", "Ended, on 28 December 2026")) sees(text)
        sees("Ends soon")
        sees("Ends in 30 days, on 30 January 2027")
        sees("Ends in 63 days, on 4 March 2027")
        val order = listOf("Insurance, Family car", "Vignette", "Tax", "Your cars").map { top(it) }
        assertEquals(order.sorted(), order)
        compose.onNodeWithText("Vignette").performClick()
        compose.onNodeWithText("3 days ago").performClick()
        compose.onNodeWithText("TEST 045").performClick()
        assertEquals(listOf("open 1", "open 1", "open 1"), done)
    }

    @Test
    fun aPartThatIsNotPaidSaysThatAPaymentIsDueBesideTheEndOfTheSamePaper() {
        val end = paper("INSURANCE", 90)
        val parts = listOf(-61L, 10L, 40L).map { end.copy(dueOn = TODAY.plusDays(it).toEpochDay(), payment = true) }
        home(Home(Part(parts + end, READ), Part(listOf(family), READ), reading = false))
        sees("61 days ago")
        sees("Payment was due on 31 October 2026")
        sees("Due soon")
        sees("Payment due on 10 January 2027")
        sees("Payment due on 9 February 2027")
        sees("Ends in 90 days, on 31 March 2027")
    }

    @Test
    fun aMissedPartBelowAnotherIsOverdue() {
        val missed = listOf(-61L, -3L).map { paper("TAX", it).copy(payment = true) }
        home(Home(Part(missed, READ), Part(listOf(family), READ), reading = false))
        sees("Overdue")
        sees("Payment was due on 28 December 2026")
    }

    @Test
    fun aPaperWithTwoDaysLeftIsShownAsEndedYesterdayThreeDaysLater() {
        val today = mutableStateOf(TODAY)
        val home =
            Home(Part(listOf(paper("INSURANCE", 1), paper("TAX", 2)), READ, problem), Part(listOf(family), READ, problem), reading = false)
        page.show { HomePage(ANNA, home, today.value, false, actions) }
        sees("Ends in 2 days, on 2 January 2027")
        today.value = TODAY.plusDays(3)
        sees("Ended yesterday, on 2 January 2027")
        sees("2 days ago")
    }

    @Test
    fun theOtherPapersComeWithTheButton() {
        val all = mutableStateOf(false)
        val home = Home(Part(List(43) { paper("TAX", 40L + it) }, READ), Part(listOf(family), READ), reading = false)
        page.show { HomePage(ANNA, home, TODAY, all.value, actions) }
        scrollTo("5 of 43 papers")
        compose.onNodeWithText("Show more papers").performClick()
        assertEquals(listOf("papers"), done)
        all.value = true
        scrollTo("Ends in 82 days, on 23 March 2027")
        compose.onNodeWithText("Show more papers").assertDoesNotExist()
    }

    @Test
    fun withOldDataThePageSaysHowOldItIsAndWhy() {
        home(Home(Part(listOf(paper("TAX", 5)), READ, problem), Part(listOf(family), READ, problem), reading = false))
        sees("Last read on 28 December 2026 at 18:40")
        sees(NO_CONNECTION) // one node: the same reason is not shown twice
        sees("Family car")
        compose.onNodeWithText("Try again").performClick()
        assertEquals(listOf("again"), done)
    }

    @Test
    fun withNothingKeptAFailureDoesNotLookLikeAnEmptyList() {
        home(Home(Part(problem = problem), Part(problem = problem), reading = false))
        sees("Your cars could not be read, and nothing is kept on this phone yet.")
        sees(NO_CONNECTION)
        compose.onNodeWithText("no car", substring = true).assertDoesNotExist()
        compose.onNodeWithText("Nothing ends", substring = true).assertDoesNotExist()
    }

    @Test
    fun loadingNoCarsAndNoPapersAreThreeStates() {
        val home = mutableStateOf<Home?>(null)
        page.show { HomePage(ANNA, home.value, TODAY, false, actions) }
        sees("Loading your cars")
        home.value = Home()
        sees("Loading your cars")
        home.value = Home(Part(emptyList(), READ), Part(emptyList(), READ), reading = false)
        sees("There is no car in your list. Add one.")
        compose.onNodeWithText("Your cars").assertDoesNotExist()
        home.value = Home(Part(emptyList(), READ), Part(listOf(family, trailer), READ), reading = false)
        sees("Nothing ends and no payment is due. Add papers in the browser, and you see here what ends next.")
        sees("No plate")
        sees("2 cars")
    }

    @Test
    fun oneAnswerMayFailWithoutTheOther() {
        val home = mutableStateOf(Home(Part(problem = problem), Part(listOf(family), READ), reading = false))
        page.show { HomePage(ANNA, home.value, TODAY, false, actions) }
        sees(NO_CONNECTION)
        sees("Family car")
        assertTrue("The problem belongs to the papers", top(NO_CONNECTION) < top("Your cars"))
        home.value = Home(Part(listOf(paper("TAX", 5)), READ), Part(problem = problem), reading = false)
        sees("5 days")
        assertTrue("The problem belongs to the cars", top(NO_CONNECTION) > top("Your cars"))
    }

    @Test
    fun aFailedNextPageIsAtTheEndAndTriedAgainByThePerson() {
        val home = Home(Part(emptyList(), READ), Part(listOf(family), READ), 20, reading = false, moreProblem = problem)
        home(home)
        sees("1 car shown")
        compose.onNodeWithText("Try again").performClick()
        assertEquals("more true", done.last())
    }

    @Test
    fun signingOutHidesTheDataAndSwitchesTheButtonOff() {
        val step = mutableStateOf(ANNA)
        val home = Home(Part(emptyList(), READ), Part(listOf(family), READ), reading = false)
        page.show { HomePage(step.value, home, TODAY, false, actions) }
        sees("Anna Schmidt")
        compose.onNodeWithText("Sign out").assertIsEnabled().performClick()
        assertEquals(listOf("out"), done)
        step.value = ANNA.copy(doing = Doing.SIGNING_OUT)
        sees("Signing out")
        compose.onNodeWithText("Sign out").assertIsNotEnabled()
        compose.onNodeWithText("Family car").assertDoesNotExist()
    }

    @Test
    fun pullingDownAndTheActionOfAScreenReaderReadAgain() {
        home(Home(Part(emptyList(), READ), Part(listOf(family), READ), reading = false))
        compose.onNode(hasScrollToNodeAction()).performTouchInput { swipeDown(durationMillis = 500) }
        compose.waitForIdle()
        assertEquals(listOf("again"), done)
        val nodes = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.CustomActions)).fetchSemanticsNodes()
        val action = nodes.flatMap { it.config[SemanticsActions.CustomActions] }.single { it.label == "Read again" }
        compose.runOnUiThread { action.action() }
        assertEquals(listOf("again", "again"), done)
    }

    @Test
    fun whileReadingAgainTheDataStaysAndAScreenReaderHearsIt() {
        home(Home(Part(emptyList(), READ), Part(listOf(family), READ)))
        sees("Family car")
        compose.onNodeWithContentDescription("Reading again").assertExists()
    }

    @Test
    fun theCarShowsWhatIsKnownAndLeavesOutTheRest() {
        val shown = mutableStateOf(OpenCar("1", family, reading = false))
        page.show { CarPage(shown.value, { done += "again" }, { done += "back" }) }
        for (text in listOf(
            "Family car",
            "Number plate",
            "TEST 045",
            "Make",
            "Toyota",
            "Model",
            "Corolla",
            "Year",
            "2015",
            "Fuel",
            "Petrol",
        )) {
            sees(text)
        }
        shown.value = OpenCar("1", family.copy(make = null, fuel = "HYDROGEN"), reading = false)
        compose.onNodeWithText("Make").assertDoesNotExist()
        compose.onNodeWithText("Fuel").assertDoesNotExist()
        shown.value = OpenCar("2", trailer, reading = false)
        sees("Only the name is known so far. Choose \"Change the car\" to add the rest.")
        compose.onNodeWithContentDescription("Back").performClick()
        compose.runOnUiThread { compose.activity.onBackPressedDispatcher.onBackPressed() }
        assertEquals(listOf("back", "back"), done)
    }

    @Test
    fun theOtherStatesOfACar() {
        val shown = mutableStateOf(OpenCar("1"))
        page.show { CarPage(shown.value, { done += "again" }, {}) }
        sees("Car")
        sees("Loading the car")
        shown.value = OpenCar("1", reading = false, problem = problem)
        sees(NO_CONNECTION)
        shown.value = OpenCar("1", family, reading = false, problem = problem)
        sees("Last read on 28 December 2026 at 18:40")
        sees("Toyota")
        compose.onNodeWithText("Try again").performClick()
        assertEquals(listOf("again"), done)
        shown.value = OpenCar("1", family, archivedAt = READ, reading = false)
        sees("Archived on 28 December 2026. Bring it back to change it.")
        shown.value = OpenCar("1", reading = false, problem = ApiProblem("CAR_NOT_FOUND"), gone = true)
        sees("This car does not exist.")
        compose.onNodeWithText("Try again").assertDoesNotExist()
    }

    @Test
    fun everyControlHasANameAndIsHighEnough() {
        val full =
            Home(Part(List(9) { paper("TAX", 40L + it) }, READ, problem), Part(listOf(family, trailer), READ, problem), reading = false)
        val home = mutableStateOf<Home?>(full)
        val car = mutableStateOf<OpenCar?>(null)
        page.show { car.value?.let { CarPage(it, {}, {}) } ?: HomePage(ANNA, home.value, TODAY, false, actions) }
        // Sign out, try again, the large number, 4 papers, more papers, 2 cars; the list draws only what is on the screen
        val names = checkControls() + scrolled("2 cars") { checkControls() }
        for (name in listOf("Sign out", "Try again", "40 days", "Tax", "Show more papers", "Family car", "Trailer")) {
            assertTrue("$name is no control in $names", names.any { name in it })
        }
        home.value = Home(Part(emptyList(), READ), Part(listOf(family), READ), 20, reading = false, moreProblem = problem)
        assertTrue("Try again" in checkControls().toString())
        car.value = OpenCar("1", family, reading = false, problem = problem)
        assertEquals(listOf("Back", "Try again", "Change the car", "Archive the car"), checkControls())
    }

    @Test
    fun of200CarsOnlyTheVisibleOnesAreDrawnAndTheRestIsReadOnScrolling() {
        service.cars = List(200) { PlayedCar(100 + it) }
        val garage = garage()
        for (last in listOf(119, 139, 159, 179, 199, 219, 239, 259, 279, 299)) {
            waitUntil("Car $last is read; asked so far: ${service.asked}") {
                compose.waitForIdle()
                garage.home.value
                    ?.cars
                    ?.all
                    .orEmpty()
                    .size >= last - 99
            }
            scrollTo("Car $last")
            val drawn = compose.onAllNodes(hasText("Car ", substring = true)).fetchSemanticsNodes().size
            assertTrue("$drawn cars are drawn", drawn in 1..30)
        }
        scrollTo("200 cars")
        assertEquals("Each page once", 10, service.asked.count { "/cars" in it })
    }

    @Test
    fun turningThePhoneKeepsThePlaceInTheListAndTheOpenCar() {
        service.cars = List(60) { PlayedCar(100 + it) }
        val garage = service.garage(KeptGarage(RuntimeEnvironment.getApplication()))
        val turned = StateRestorationTester(compose)
        turned.setContent { AppTheme { GaragePages(ANNA, garage, Days(service.clock), {}) } }
        garage.waitForHome()
        scrollTo("Car 115")
        val before = top("Car 115")
        turned.emulateSavedInstanceStateRestore()
        sees("Car 115")
        assertEquals(before, top("Car 115"), 1f)

        compose.onNodeWithText("Car 115").performClick()
        compose.onNodeWithContentDescription("Back").assertIsDisplayed()
        turned.emulateSavedInstanceStateRestore()
        sees("Car 115")
        compose.onNodeWithContentDescription("Back").performClick()
        assertEquals("After the way back", before, top("Car 115"), 1f)
        assertEquals("Turning reads nothing again", 1, service.asked.count { "deadlines" in it })
    }

    @Test
    fun aTapOnAPaperOpensItsCar() {
        val car = PlayedCar(1, "Family car", ""","make":"Toyota"""")
        service.cars = listOf(car)
        service.papers = listOf(PlayedPaper(car, "TAX", LocalDate.of(2027, 1, 12)))
        garage().waitForHome()
        compose.onNodeWithText("12 days").performClick()
        sees("Toyota")
        compose.onNodeWithContentDescription("Back").performClick()
        sees("What ends next")
    }

    private fun garage() =
        service.garage(KeptGarage(RuntimeEnvironment.getApplication())).also { garage ->
            page.show { GaragePages(ANNA, garage, Days(service.clock), {}) }
        }

    private fun home(home: Home) = page.show { HomePage(ANNA, home, TODAY, false, actions) }

    private fun paper(
        kind: String,
        days: Long,
    ) = Paper("$kind $days", "1", "Family car", kind, TODAY.plusDays(days).toEpochDay())

    private fun sees(text: String) = compose.onNodeWithText(text, useUnmergedTree = true).assertIsDisplayed()

    private fun scrollTo(text: String) = compose.onNode(hasScrollToNodeAction()).performScrollToNode(hasText(text))

    private fun <T> scrolled(
        to: String,
        then: () -> T,
    ): T {
        scrollTo(to)
        return then()
    }

    private fun top(text: String) =
        compose
            .onNodeWithText(text, useUnmergedTree = true)
            .fetchSemanticsNode()
            .positionInRoot.y

    /** Checks everything that can be pressed and is fully on the screen, and gives its names. */
    private fun checkControls(): List<String> {
        compose.waitForIdle()
        val screen = compose.onRoot().fetchSemanticsNode().size
        val nodes = compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick)).fetchSemanticsNodes()
        val room = with(compose.density) { Sizes.Touch.toPx() }
        val whole = nodes.filter { it.positionInRoot.y >= room / 2 && it.positionInRoot.y + it.size.height <= screen.height - room / 2 }
        return whole.map { node ->
            val texts =
                node.config
                    .getOrNull(SemanticsProperties.Text)
                    .orEmpty()
                    .map { it.text }
            val name = (texts + node.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty()).joinToString()
            assertTrue("A control has no name", name.isNotBlank())
            page.assertHighEnough(name, node)
            name
        }
    }

    private companion object {
        val ANNA = Step.SignedIn("Anna Schmidt")
        val TODAY: LocalDate = LocalDate.of(2026, 12, 31)
        val READ = Instant.parse("2026-12-28T16:40:00Z").toEpochMilli()
    }
}
