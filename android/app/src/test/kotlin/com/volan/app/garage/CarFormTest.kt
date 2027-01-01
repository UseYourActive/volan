package com.volan.app.garage

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.volan.app.PartRule
import com.volan.app.api.Calls
import com.volan.app.garage.PlayedGarage.Companion.idOf
import com.volan.app.garage.PlayedGarage.PlayedCar
import com.volan.app.shared.Place
import com.volan.app.signin.PlayedVolan.Companion.waitUntil
import com.volan.app.signin.Step
import com.volan.app.theme.AppTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.util.concurrent.CountDownLatch

private const val NO_CONNECTION = "There is no connection. You can fill in the form, but it can only be saved when the connection is back."
private const val NO_ANSWER = "The server does not answer. Check your connection and try again."
private const val KEPT = "We kept what you typed. Check it and save."

/** Adding, changing and archiving from the page to a played service and back. */
@RunWith(RobolectricTestRunner::class)
class CarFormTest {
    @get:Rule(order = 0)
    val service = PlayedGarage()

    @get:Rule(order = 1)
    val page = PartRule { RuntimeEnvironment.setQualifiers("+w390dp-h1600dp") }

    private val compose get() = page.compose
    private val turned by lazy { StateRestorationTester(compose) }
    private var garage by mutableStateOf<Garage?>(null)
    private var person by mutableStateOf<String?>("anna")
    private var features by mutableStateOf(emptyList<CarFeature>())
    private val family =
        PlayedCar(1, "Family car", ""","plate":"TEST 045","make":"Moskvich","model":"412","year":1985,"fuel":"PETROL"""")

    @Test
    fun aNewCarIsInTheListAfterSavingWithTheKeysOfItsMakeAndModel() {
        openForm()
        type("Name", " Family car ")
        choose("Make (optional)", "toy", "Toyota")
        choose("Model (optional)", "cor", "Corolla")
        type("Number plate (optional)", "test 001")
        type("Year (optional)", "2015")
        press("More")
        press("Fuel (optional)")
        press("Diesel")
        press("Add the car")
        sees("The car \"Family car\" was added.")
        compose.onNodeWithText("Your cars").assertIsDisplayed()
        compose.onNodeWithText("Family car").assertIsDisplayed()
        assertEquals(
            """{"name":"Family car","plate":"test 001","makeKey":"toyota","modelKey":"corolla","year":2015,"fuel":"DIESEL"}""",
            service.changes.single()[3],
        )
        press("Add a car")
        compose.onNode(field("Name")).assertTextContains("")
    }

    @Test
    fun theMainButtonOfANewFormIsVisibleWithoutScrolling() {
        openForm()
        val phone = with(compose.density) { 844.dp.toPx() }
        val button = compose.onNodeWithText("Add the car").fetchSemanticsNode()
        assertTrue("${button.boundsInRoot}", button.boundsInRoot.bottom <= phone)
    }

    @Test
    fun everyWrongValueIsExplainedAtItsFieldAndNothingIsSent() {
        openForm()
        press("Add the car")
        sees("Write a name for the car.")
        compose.onNode(field("Name")).assertIsFocused()
        assertEquals(
            "Write a name for the car.",
            field("Name").let { compose.onNode(it).fetchSemanticsNode().config[SemanticsProperties.Error] },
        )
        type("Name", "x".repeat(61))
        type("Number plate (optional)", "x".repeat(13))
        type("Year (optional)", "1899")
        press("Add the car")
        sees("Write a shorter name, at most 60 characters.")
        sees("Write at most 12 characters.")
        sees("Write a year from 1900 to 2027.")
        type("Name", "x".repeat(60))
        type("Number plate (optional)", "")
        type("Year (optional)", "2028")
        compose.onNode(field("Year (optional)")).performImeAction()
        compose.onNode(field("Year (optional)")).assertIsFocused()
        assertEquals(emptyList<Any>(), service.changes)
        type("Year (optional)", "2027")
        compose.onNode(field("Year (optional)")).performImeAction()
        sees("The car \"${"x".repeat(60)}\" was added.")
    }

    @Test
    fun cyrillicAndLatinFindAudiAndOnlyAnEntryOfTheListIsSent() {
        openForm()
        type("Name", "Car")
        for (text in listOf("ау", "au")) {
            type("Make (optional)", text)
            sees("Audi")
            compose.onNodeWithText("Toyota").assertDoesNotExist()
        }
        press("Add the car")
        sees("Choose from the list, or leave the field empty.")
        assertEquals(emptyList<Any>(), service.changes)
        type("Make (optional)", "zzz")
        sees("Nothing in the list fits.")
        // A text that is exactly one entry counts as chosen
        type("Make (optional)", "шкода")
        press("Add the car")
        sees("The car \"Car\" was added.")
        assertEquals("""{"name":"Car","makeKey":"skoda"}""", service.changes.single()[3])
    }

    @Test
    fun withoutAMakeTheModelIsOffAndAnotherMakeEmptiesIt() {
        openForm()
        compose.onNode(field("Model (optional)")).assertIsNotEnabled().assertTextContains("Choose the make first")
        choose("Make (optional)", "audi", "Audi")
        choose("Model (optional)", "a", "A4")
        compose.onNode(field("Model (optional)")).assertTextContains("A4")
        press("Make (optional)")
        compose.onNode(hasText("Audi") and hasSetTextAction().not()).assertIsSelected()
        press("Toyota")
        compose.onNode(field("Model (optional)")).assertTextContains("")
        press("Model (optional)")
        sees("Yaris")
        compose.onNodeWithText("A6").assertDoesNotExist()
    }

    @Test
    fun theChosenEntryStaysAlsoWhenTheTypedTextIsTheNameOfAnotherOne() {
        openForm()
        choose("Make (optional)", "audi", "Audi")
        choose("Model (optional)", "A4", "A4 Allroad")
        compose.onNode(field("Model (optional)")).assertTextContains("A4 Allroad")
        type("Name", "Car")
        press("Add the car")
        sees("The car \"Car\" was added.")
        assertEquals("""{"name":"Car","makeKey":"audi","modelKey":"a4 allroad"}""", service.changes.single()[3])
    }

    @Test
    fun aPastedLineBreakNeitherSendsNorLosesTheText() {
        openForm()
        type("Name", "Car")
        type("Number plate (optional)", "TEST 001\n")
        compose.onNode(field("Number plate (optional)")).assertTextContains("TEST 001")
        assertEquals(emptyList<Any>(), service.changes)
        // Enter alone sends
        type("Number plate (optional)", "TEST 001\n")
        sees("The car \"Car\" was added.")
        assertEquals("""{"name":"Car","plate":"TEST 001"}""", service.changes.single()[3])
    }

    @Test
    fun whatIsTypedRightBeforeSendingIsSentToo() {
        openForm()
        type("Name", "Car")
        val plate = compose.onNode(field("Number plate (optional)")).fetchSemanticsNode().config
        // All of it before the page is drawn again
        compose.runOnUiThread {
            for (text in listOf("TEST 001", "TEST 001\n")) assertTrue(plate[SemanticsActions.SetText].action!!(AnnotatedString(text)))
        }
        sees("The car \"Car\" was added.")
        assertEquals("""{"name":"Car","plate":"TEST 001"}""", service.changes.single()[3])
    }

    @Test
    fun aTextThatIsEmptiedAtOnceIsNotSent() {
        openForm()
        type("Name", "Car")
        val plate = compose.onNode(field("Number plate (optional)")).fetchSemanticsNode().config
        compose.runOnUiThread { for (text in listOf("T", "")) assertTrue(plate[SemanticsActions.SetText].action!!(AnnotatedString(text))) }
        press("Add the car")
        sees("The car \"Car\" was added.")
        assertEquals("""{"name":"Car"}""", service.changes.single()[3])
    }

    @Test
    fun aRefusalIsShownAtItsFieldOrAboveTheFormAndNothingTypedIsLost() {
        openForm()
        type("Name", "Family car")
        choose("Make (optional)", "audi", "Audi")
        type("Year (optional)", "2027")
        val refusals =
            listOf(
                422 to """"code":"MAKE_NOT_IN_LIST"""" to
                    "This make is not in the list. Choose one from the list, or leave make and model empty.",
                400 to """"code":"INVALID_REQUEST","errors":[{"field":"year","message":"no"}]""" to "Write a year from 1900 to 2027.",
            )
        for ((refusal, sentence) in refusals) {
            service.refusal = refusal.first to """{"title":"No","status":${refusal.first},${refusal.second}}"""
            press("Add the car")
            sees(sentence)
        }
        compose.onNode(field("Year (optional)")).assertIsFocused()
        type("Year (optional)", "2026")
        compose.onNodeWithText("Write a year", substring = true).assertDoesNotExist()
        service.refusal = 503 to """{"title":"No","status":503,"code":"SYSTEM_UNAVAILABLE","requestId":"abc"}"""
        press("Add the car")
        sees("The service is not available right now. Please try again in a few minutes.")
        sees("Number of the request: abc")
        assertTrue(top("Number of the request: abc") < top("Family car"))
        for (text in listOf("Family car", "Audi", "2026")) sees(text)
    }

    @Test
    fun aSecondPressAfterALostAnswerAddsOneCarAndAChangedFormIsSomethingElse() {
        openForm()
        type("Name", "Family car")
        service.lost = true
        press("Add the car")
        sees(NO_ANSWER)
        service.lost = false
        press("Add the car")
        sees("The car \"Family car\" was added.")
        assertEquals(1, service.cars.size)
        assertEquals(
            1,
            service.changes
                .map { it[2] }
                .toSet()
                .size,
        )

        press("Add a car")
        type("Name", "Van")
        service.lost = true
        press("Add the car")
        sees(NO_ANSWER)
        service.lost = false
        type("Name", "Old van")
        press("Add the car")
        sees("The car \"Old van\" was added.")
        assertEquals(
            "Another content has another key",
            3,
            service.changes
                .map { it[2] }
                .toSet()
                .size,
        )
    }

    @Test
    fun whatWasTypedIsThereAfterTurningAndAfterTheEndOfTheProcess() {
        openForm()
        type("Name", "Family car")
        choose("Make (optional)", "audi", "Audi")
        service.lost = true
        press("Add the car")
        sees(NO_ANSWER)
        service.lost = false
        turned.emulateSavedInstanceStateRestore()
        sees("Family car")
        compose.onNodeWithText(KEPT).assertDoesNotExist()

        garage = service.garage(KeptGarage(RuntimeEnvironment.getApplication()))
        turned.emulateSavedInstanceStateRestore()
        sees(KEPT)
        for (text in listOf("Family car", "Audi")) sees(text)
        press("Add the car")
        sees("The car \"Family car\" was added.")
        assertEquals("The key outlives the process, too", 1, service.cars.size)
    }

    @Test
    fun whoSignsInAgainFindsWhatTheyTypedAndNobodyElseDoes() {
        openForm()
        type("Name", "Family car")
        val kept = KeptGarage(RuntimeEnvironment.getApplication())
        compose.runOnUiThread { garage = service.garage(kept) }
        sees(KEPT)
        sees("Family car")
        person = "boris"
        sees("What ends next")
        press("Add a car")
        compose.onNodeWithText("Family car").assertDoesNotExist()
        compose.onNodeWithText(KEPT).assertDoesNotExist()
    }

    @Test
    fun whatWasTypedBeforeThePersonWasKnownIsNotShownToWhoeverSignsInNext() {
        person = null
        openForm()
        type("Name", "Family car")
        val kept = KeptGarage(RuntimeEnvironment.getApplication())
        compose.runOnUiThread {
            garage = service.garage(kept)
            person = "boris"
        }
        sees("What ends next")
        press("Add a car")
        compose.onNodeWithText("Family car").assertDoesNotExist()
        compose.onNodeWithText(KEPT).assertDoesNotExist()
        // The first answer of the sign-in says who it is: nothing ended
        person = null
        compose.waitForIdle()
        type("Name", "Van")
        person = "boris"
        compose.waitForIdle()
        sees("Van")
    }

    @Test
    fun whatWasTypedStaysWhenTheProcessEndsBeforeThePersonIsKnown() {
        person = null
        openForm()
        type("Name", "Family car")
        val kept = KeptGarage(RuntimeEnvironment.getApplication())
        // A new process without a connection: the sign-in has not said yet who it is
        compose.runOnUiThread { garage = service.garage(kept) }
        sees(KEPT)
        sees("Family car")
        person = "anna"
        compose.waitForIdle()
        sees(KEPT)
        sees("Family car")
    }

    @Test
    fun goingBackAsksOnlyWhenSomethingWouldBeLost() {
        openForm()
        back()
        sees("What ends next")
        press("Add a car")
        type("Name", "Family car")
        back()
        press("Keep it")
        sees("Family car")
        compose.runOnUiThread { compose.activity.onBackPressedDispatcher.onBackPressed() }
        sees("Discard what you typed?")
        press("Discard what you typed")
        sees("What ends next")
        press("Add a car")
        compose.onNodeWithText("Family car").assertDoesNotExist()
    }

    @Test
    fun withoutAConnectionTheFormSaysSoAtOnceAndKeepsNothingOnThePhone() {
        start()
        sees("There is no car in your list. Add one.")
        service.held["/makes"] = CountDownLatch(1)
        service.failing["/makes"] = PlayedGarage.NO_ANSWER
        service.failing["/cars"] = PlayedGarage.NO_ANSWER
        press("Add a car")
        service.held.remove("/makes")!!.countDown()
        sees(NO_CONNECTION)
        sees("The list could not be loaded. The rest can be filled in and saved.")
        type("Name", "Family car")
        press("Add the car")
        sees(NO_ANSWER)
        sees("Family car")
        compose.onNodeWithText(NO_CONNECTION).assertDoesNotExist()
        assertEquals(
            emptyList<Any>(),
            garage!!
                .home.value!!
                .cars.all,
        )
        service.failing.clear()
        type("Name", "Family cars")
        waitUntil("the lists are back") {
            compose.mainClock.advanceTimeBy(6_000)
            compose.onAllNodesWithText("Such as Toyota").fetchSemanticsNodes().isNotEmpty()
        }
        compose.onNodeWithText(NO_CONNECTION).assertDoesNotExist()
    }

    @Test
    fun aChangeKeepsTheOldTextsAndWhatTheFormDidNotTouch() {
        service.cars = listOf(family)
        start()
        press("Family car")
        press("Change the car")
        sees("Moskvich")
        assertEquals(2, compose.onAllNodesWithText("This is not in the list. It may stay as it is.").fetchSemanticsNodes().size)
        type("Name", "Old car")
        // Meanwhile somebody changes the plate somewhere else
        service.cars = listOf(PlayedCar(1, "Family car", family.more.replace("045", "046")))
        compose.runOnUiThread { garage!!.readCarAgain() }
        sees("TEST 046")
        press("Save the changes")
        sees("The changes are saved.")
        sees("Change the car")
        val (method, path, _, body) = service.changes.single()
        assertEquals("PUT /garage/v1/cars/${idOf(1)}", "$method $path")
        assertEquals("""{"name":"Old car","plate":"TEST 046","make":"Moskvich","model":"412","year":1985,"fuel":"PETROL"}""", body)
        back()
        sees("Old car")
    }

    @Test
    fun aCarThatCannotBeReadIsNotChanged() {
        service.cars = listOf(family)
        start()
        press("Family car")
        sees("Moskvich")
        service.failing[idOf(1)] = 500
        press("Change the car")
        sees("Something went wrong on our side. Please try it again later.")
        compose.onNodeWithText("Save the changes").assertDoesNotExist()
        service.failing.clear()
        press("Try again")
        type("Name", "Old car")

        service.failing[idOf(1)] = 500
        garage = service.garage(KeptGarage(RuntimeEnvironment.getApplication()))
        turned.emulateSavedInstanceStateRestore()
        sees("Something went wrong on our side. Please try it again later.")
        sees("Old car")
        press("Save the changes")
        compose.waitForIdle()
        assertEquals(emptyList<Any>(), service.changes)
    }

    @Test
    fun archivingAsksFirstAndBringingBackWorks() {
        service.cars = listOf(family, PlayedCar(2, "Old van"))
        start()
        press("Old van")
        press("Archive the car")
        sees("Archive this car?")
        press("Keep it in the list")
        assertEquals(emptyList<Any>(), service.changes)
        press("Archive the car")
        compose.onNode(hasText("Archive the car") and hasAnyAncestor(isDialog())).performClick()
        sees("The car is archived. You find it under \"Archived cars\".")
        sees("Archived on 31 December 2026. Bring it back to change it.")
        compose.onNodeWithText("Change the car").assertDoesNotExist()
        back()
        sees("1 car")
        compose.onNodeWithText("Old van").assertDoesNotExist()
        press("Archived cars")
        press("Old van")
        press("Bring back")
        sees("The car is back in your list.")
        sees("Change the car")
        back()
        sees("You have no archived cars.")
        back()
        sees("2 cars")
        sees("Old van")
    }

    @Test
    fun aCarThatIsArchivedMeanwhileIsBroughtBackWithEverythingTyped() {
        service.cars = listOf(family)
        start()
        press("Family car")
        press("Change the car")
        type("Name", "Old car")
        service.archived += 1
        press("Save the changes")
        sees("This car is archived. Bring it back to change it.")
        compose.onNodeWithText("Save the changes").assertDoesNotExist()
        press("Bring back")
        sees("The car is back in your list.")
        sees("Old car")
        press("Save the changes")
        sees("The changes are saved.")
    }

    @Test
    fun aStrangerGetsNothingAndNothingStaysOnThePhone() {
        for ((status, code) in listOf(404 to "CAR_NOT_FOUND", 403 to "NOT_ALLOWED")) {
            service.cars = listOf(family)
            service.refusal = null
            if (garage == null) start() else compose.runOnUiThread { garage!!.readAgain() }
            press("Family car")
            press("Change the car")
            type("Name", "Mine")
            service.refusal = status to """{"title":"No","status":$status,"code":"$code"}"""
            service.cars = emptyList()
            press("Save the changes")
            sees("This car does not exist.")
            compose.onNodeWithText("Mine").assertDoesNotExist()
            assertEquals(
                emptyList<Any>(),
                garage!!
                    .home.value!!
                    .cars.all,
            )
            back()
            sees("This car does not exist.")
            compose.onNodeWithText("Change the car").assertDoesNotExist()
            compose.onNodeWithText("Archive the car").assertDoesNotExist()
            back()
        }
    }

    @Test
    fun archivedCarsComeInPagesAndAFailureIsNotAnEmptyList() {
        service.failing["archived=true"] = 500
        start()
        press("Archived cars")
        sees("Something went wrong on our side. Please try it again later.")
        compose.onNodeWithText("You have no archived cars.").assertDoesNotExist()
        service.failing.clear()
        service.cars = List(30) { PlayedCar(100 + it) }
        service.archived += (100..129).toList()
        press("Try again")
        sees("Car 100")
        compose.runOnUiThread { garage!!.readMoreArchived() }
        waitUntil("the second page") {
            garage!!
                .archived.value!!
                .cars.all!!
                .size == 30
        }
    }

    @Test
    fun aFeatureHasItsEntryOnThePageOfTheCarAndAPageOfItsOwn() {
        features =
            listOf(
                object : CarFeature {
                    override val name = "played"

                    @androidx.compose.runtime.Composable
                    override fun Entry(
                        car: CarOfFeature,
                        onOpen: () -> Unit,
                    ) = com.volan.app.shared
                        .SecondButton("Played of ${car.name}", onOpen)

                    @androidx.compose.runtime.Composable
                    override fun Page(
                        car: CarOfFeature,
                        onBack: () -> Unit,
                    ) {
                        val calls = car.own("played ${car.carId}") { calls, _ -> calls }
                        assertEquals(Calls::class, calls::class)
                        com.volan.app.shared
                            .SecondButton("Page of ${car.carId.takeLast(1)}", onBack)
                    }
                },
            )
        service.cars = listOf(family)
        start()
        press("Family car")
        sees("Played of Family car")
        assertTrue(top("Change the car") < top("Played of Family car") && top("Played of Family car") < top("Archive the car"))
        press("Played of Family car")
        turned.emulateSavedInstanceStateRestore()
        press("Page of 1")
        sees("Change the car")
    }

    @Test
    fun everyControlOfTheFormHasANameAndIsHighEnough() {
        service.failing["/models"] = 500
        openForm()
        press("More")
        press("Make (optional)")
        sees("Audi")
        val names = checkControls()
        for (name in listOf(
            "Back",
            "Name",
            "Make (optional)",
            "Audi",
            "Model (optional)",
            "Number plate (optional)",
            "Year (optional)",
            "More",
            "Fuel (optional)",
            "Add the car",
        )) {
            assertTrue("$name is no control in $names", names.any { name in it })
        }
        press("Audi")
        sees("Try again")
        assertTrue("Try again" in checkControls())
        back()
        assertFalse(checkControls().isEmpty())
        press("Discard what you typed")
        sees("What ends next")
        val home = checkControls()
        assertTrue("$home", home.containsAll(listOf("Add a car", "Archived cars")))
        assertNotEquals(emptyList<String>(), home)
    }

    private fun openForm() {
        start()
        press("Add a car")
        sees("Such as Toyota")
    }

    private fun start() {
        garage = service.garage(KeptGarage(RuntimeEnvironment.getApplication()))
        turned.setContent {
            val place = Place.remembered()
            // Another sign-in begins with new pages; the place stays
            androidx.compose.runtime.key(garage) {
                AppTheme { GaragePages(Step.SignedIn("Anna Schmidt"), garage!!, Days(service.clock), {}, place, person, features) }
            }
        }
        sees("What ends next")
    }

    private fun field(name: String) = hasText(name) and SemanticsMatcher.keyIsDefined(SemanticsProperties.EditableText)

    private fun type(
        name: String,
        text: String,
    ) {
        waitUntil("$name is there") { compose.onAllNodes(field(name)).fetchSemanticsNodes().isNotEmpty() }
        compose.onNode(field(name)).performScrollTo().performClick()
        compose.onNode(field(name)).performTextReplacement(text)
        compose.waitForIdle()
    }

    private fun choose(
        name: String,
        text: String,
        entry: String,
    ) {
        type(name, text)
        press(entry)
    }

    private fun press(text: String) {
        sees(text)
        compose.onAllNodesWithText(text).fetchSemanticsNodes()
        val pressed = compose.onAllNodes(hasText(text) and SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick))
        pressed[pressed.fetchSemanticsNodes().size - 1].performClick()
        compose.waitForIdle()
    }

    private fun back() {
        compose.onNodeWithContentDescription("Back").performClick()
        compose.waitForIdle()
    }

    /** Waits for the answers of the service. */
    private fun sees(text: String) =
        waitUntil("\"$text\" is on the page") {
            compose.waitForIdle()
            compose.onAllNodesWithText(text, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty() ||
                compose.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty()
        }

    private fun top(text: String) =
        compose
            .onAllNodesWithText(text, useUnmergedTree = true)
            .fetchSemanticsNodes()
            .first()
            .positionInRoot.y

    private fun checkControls(): List<String> {
        compose.waitForIdle()
        return compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick)).fetchSemanticsNodes().map { node ->
            val said = node.config
            val name =
                (
                    said.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } +
                        said.getOrNull(SemanticsProperties.ContentDescription).orEmpty()
                ).joinToString()
            assertTrue("A control has no name", name.isNotBlank())
            page.assertHighEnough(name, node)
            name
        }
    }
}
