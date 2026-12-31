package com.volan.app.signin

import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import com.volan.app.PartRule
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.theme.Sizes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

private const val SERVER = "https://volan.example.com"

/** What a person sees and does in each step; how it looks is in the pictures. */
@RunWith(RobolectricTestRunner::class)
class SignInPagesTest {
    @get:Rule
    val page = PartRule { RuntimeEnvironment.setQualifiers("+w390dp-h844dp") }

    private val done = mutableListOf<String>()
    private val problem = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)

    @Test
    fun anAddressIsSentWithTheButtonAndWithTheKeyboard() {
        server(Step.ChooseServer(""))
        page.compose.onNodeWithText("Connect").performClick() // also when it is empty: then the page says what is missing
        field().performTextInput(SERVER)
        page.compose.onNodeWithText("Connect").performClick()
        field().performImeAction()
        field().performTextInput("\n")
        assertEquals(listOf("connect ", "connect $SERVER", "connect $SERVER", "connect $SERVER"), done)
    }

    @Test
    fun aWrongAddressIsExplainedAtItsFieldAndStays() {
        val step = mutableStateOf(Step.ChooseServer(""))
        page.show { ServerPage(step.value, {}, {}) }
        for ((fault, sentence) in mapOf(
            AddressFault.EMPTY to "Enter the address of your Volan.",
            AddressFault.NO_ADDRESS to "Write the whole address, for example https://volan.example.com.",
            AddressFault.NOT_SAFE to "The address must begin with https://, so that nobody can read along.",
            AddressFault.NO_VOLAN to "No Volan answers at this address. Check how it is written.",
        )) {
            field().performTextReplacement("typed")
            step.value = Step.ChooseServer("typed", fault = fault)
            page.compose.onNodeWithText(sentence, useUnmergedTree = true).assertIsDisplayed()
            field().assertIsFocused().assert(hasText("typed"))
        }
    }

    @Test
    fun whileTheServerIsLookedForNothingIsSentAgain() {
        server(Step.ChooseServer(SERVER, looking = true))
        page.compose.onNodeWithText("Connect").assertIsNotEnabled()
        page.compose.onNodeWithText("Looking for your Volan").assertIsDisplayed()
        field().performImeAction()
        assertEquals(emptyList<String>(), done)
    }

    @Test
    fun aServerThatDoesNotAnswerCanBeAskedAgain() {
        server(Step.ChooseServer(SERVER, problem = problem))
        page.compose.onNodeWithText("The server does not answer. Check your connection and try again.").assertIsDisplayed()
        page.compose.onNodeWithText("Try again").performClick()
        assertEquals(listOf("connect $SERVER"), done)
    }

    @Test
    fun theWayBackIsOnlyThereWhenAServerIsKnown() {
        val step = mutableStateOf(Step.ChooseServer(""))
        page.show { ServerPage(step.value, {}, { done += "back" }) }
        page.compose.onNodeWithContentDescription("Back").assertDoesNotExist()
        step.value = Step.ChooseServer(SERVER, before = Step.SignedOut(SERVER))
        page.compose.onNodeWithContentDescription("Back").performClick()
        page.compose.runOnUiThread {
            page.compose.activity.onBackPressedDispatcher
                .onBackPressed()
        }
        assertEquals(listOf("back", "back"), done)
    }

    @Test
    fun whoeverIsNotSignedInReadsWhyAndGetsTheRightButton() {
        val step = mutableStateOf(Step.SignedOut(SERVER))
        page.show { WelcomePage(step.value, { done += "another: $it" }, {}) }
        for ((why, said) in mapOf(
            SignedOutWhy.READY to ("Sign in to see your cars." to "Sign in"),
            SignedOutWhy.CLOSED to
                ("You were not signed in. You can choose another account and try again." to "Choose another account"),
            SignedOutWhy.REFUSED to
                (
                    "This account is not invited. Choose another account, or ask the person who runs Volan to invite you." to
                        "Choose another account"
                ),
            SignedOutWhy.FAILED to ("Signing in did not work. Please try it again." to "Sign in"),
            SignedOutWhy.NO_BROWSER to ("This phone has no browser. Install one, then sign in." to "Sign in"),
            SignedOutWhy.ENDED to ("You were signed out because the time was over. Sign in to go on." to "Sign in"),
            SignedOutWhy.SIGNED_OUT to ("You are signed out." to "Sign in"),
            SignedOutWhy.ONLY_HERE to
                (
                    "You are signed out on this phone. The server did not answer, so it may still list this sign-in for a while." to
                        "Sign in"
                ),
        )) {
            done.clear()
            step.value = Step.SignedOut(SERVER, why)
            page.compose
                .onNodeWithText(said.first)
                .assertIsDisplayed()
                .assert(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
            page.compose
                .onNodeWithText(said.second)
                .assertIsEnabled()
                .performClick()
            assertEquals("$why", listOf("another: ${said.second == "Choose another account"}"), done)
            val invited =
                page.compose
                    .onAllNodes(hasText("invited", substring = true))
                    .fetchSemanticsNodes()
                    .size
            assertEquals("$why speaks of an invitation", if (why in setOf(SignedOutWhy.READY, SignedOutWhy.REFUSED)) 1 else 0, invited)
        }
    }

    @Test
    fun whileTheBrowserOpensNothingCanBePressedTwice() {
        page.show { WelcomePage(Step.SignedOut(SERVER, doing = Doing.OPENING), {}, {}) }
        page.compose.onNodeWithText("Opening the sign-in").assertIsDisplayed()
        page.compose.onNodeWithText("Sign in").assertIsNotEnabled()
        page.compose.onNodeWithText("Use another server").assertIsNotEnabled()
    }

    @Test
    fun aPersonWhoIsSignedInSeesTheirNameAndCanSignOut() {
        page.show { SignedInPage(Step.SignedIn("Anna Schmidt"), {}, { done += "out" }) }
        page.compose.onNodeWithText("Anna Schmidt").assertIsDisplayed()
        page.compose.onNodeWithText("Sign out").performClick()
        assertEquals(listOf("out"), done)
    }

    @Test
    fun withoutAConnectionThePersonStaysSignedInAndCanTryAgain() {
        page.show { SignedInPage(Step.SignedIn(problem = problem), { done += "again" }, {}) }
        page.compose.onNodeWithText("You are signed in").assertIsDisplayed()
        page.compose.onNodeWithText("Try again").performClick()
        page.compose.onNodeWithText("Sign out").assertIsEnabled()
        assertEquals(listOf("again"), done)
    }

    @Test
    fun whileSigningInAndOutTheButtonIsOffAndThePageSaysWhatHappens() {
        val step = mutableStateOf(Step.SignedIn(doing = Doing.SIGNING_IN))
        page.show { SignedInPage(step.value, {}, {}) }
        page.compose.onNodeWithText("Signing you in").assertIsDisplayed()
        page.compose.onNodeWithText("Sign out").assertIsNotEnabled()
        step.value = Step.SignedIn("Anna Schmidt", Doing.SIGNING_OUT)
        page.compose.onNodeWithText("Signing out").assertIsDisplayed()
        page.compose.onNodeWithText("Sign out").assertIsNotEnabled()
    }

    @Test
    fun everyControlHasANameAndIsHighEnough() {
        val before = Step.SignedOut(SERVER)
        val steps =
            listOf(
                Step.ChooseServer("", before, fault = AddressFault.EMPTY) to 3,
                Step.ChooseServer(SERVER, before, problem = problem) to 4,
                before to 2,
                Step.SignedOut(SERVER, SignedOutWhy.CLOSED, problem = problem) to 3,
                Step.SignedIn("Anna Schmidt", problem = problem) to 2,
            )
        val shown = mutableStateOf<Step>(before)
        page.show {
            when (val step = shown.value) {
                is Step.ChooseServer -> ServerPage(step, {}, {})
                is Step.SignedOut -> WelcomePage(step, {}, {})
                is Step.SignedIn -> SignedInPage(step, {}, {})
            }
        }
        for ((step, count) in steps) {
            shown.value = step
            page.compose.waitForIdle()
            // LazyColumn and the text of the field have actions too; what a person presses has a click
            val controls = page.compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick))
            val nodes = controls.fetchSemanticsNodes()
            assertEquals("Controls of $step", count, nodes.size)
            for ((i, node) in nodes.withIndex()) {
                val name =
                    node.config
                        .getOrNull(SemanticsProperties.Text)
                        .orEmpty()
                        .map { it.text } +
                        node.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty()
                assertTrue("A control of $step has no name", name.any(String::isNotBlank))
                val height = with(page.compose.density) { node.touchBoundsInRoot.height.toDp() }
                assertTrue("$name of $step is $height high", height >= Sizes.Touch)
                controls[i].assertIsDisplayed()
            }
        }
    }

    private fun server(step: Step.ChooseServer) = page.show { ServerPage(step, { done += "connect $it" }, {}) }

    private fun field() = page.compose.onNode(hasSetTextAction())
}
