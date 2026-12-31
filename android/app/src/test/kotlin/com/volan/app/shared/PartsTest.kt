package com.volan.app.shared

import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertTouchHeightIsEqualTo
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import com.volan.app.PartRule
import com.volan.app.theme.Sizes
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/** What each part does; how it looks is in the pictures. */
@RunWith(RobolectricTestRunner::class)
class PartsTest {
    @get:Rule
    val part = PartRule()

    private val done = mutableListOf<String>()

    @Test
    fun loadingSaysWhatIsComing() {
        part.show { Loading("Loading the list") }
        part.compose
            .onNodeWithText("Loading the list")
            .assertIsDisplayed()
            .assert(isSaid(LiveRegionMode.Polite))
        part.compose.onNode(SemanticsMatcher.keyIsDefined(SemanticsProperties.ProgressBarRangeInfo)).assertIsDisplayed()
    }

    @Test
    fun emptyOffersWhatToDoNow() {
        part.show { Empty("Nothing here yet.", action = "Add one", onAction = { done += "add" }) }
        part.compose.onNodeWithText("Nothing here yet.").assertIsDisplayed()
        part.compose.onNodeWithText("Add one").performClick()
        assertEquals(listOf("add"), done)
    }

    @Test
    fun emptyWithoutAnActionHasNoButton() {
        part.show { Empty("Nothing here.") }
        part.compose.onNode(isButton()).assertDoesNotExist()
    }

    @Test
    fun aProblemShowsTheNumberAndCanBeTriedAgain() {
        part.show { Problem("It did not work.", number = "abc-1", onAgain = { done += "again" }) }
        part.compose
            .onNodeWithText("It did not work.")
            .assertIsDisplayed()
            .assert(isSaid(LiveRegionMode.Assertive))
        part.compose.onNodeWithText("Number of the request: abc-1").assertIsDisplayed()
        part.compose.onNodeWithText("Try again").performClick()
        assertEquals(listOf("again"), done)
    }

    @Test
    fun aProblemWithoutNumberThatCannotBeRepeatedShowsNeither() {
        part.show { Problem("You may not do this.") }
        part.compose.onNodeWithText("Number of the request", substring = true).assertDoesNotExist()
        part.compose.onNode(isButton()).assertDoesNotExist()
    }

    @Test
    fun onlyAClearYesDoesWhatWasAsked() {
        part.show { Question() }
        part.compose.onNodeWithText("Delete it").performClick()
        assertEquals(listOf("yes"), done)
    }

    @Test
    fun noKeepsEverything() {
        part.show { Question() }
        part.compose.onNodeWithText("Keep it").performClick()
        assertEquals(listOf("no"), done)
    }

    @Test
    fun aPageHasATitleAndAWayBack() {
        part.show { PageFrame("The title", onBack = { done += "back" }) { item { Text("Content") } } }
        part.compose
            .onNodeWithText("The title")
            .assertIsDisplayed()
            .assert(isHeading())
        part.compose.onNodeWithText("Content").assertIsDisplayed()
        part.compose
            .onNodeWithContentDescription("Back")
            .assertTouchHeightIsEqualTo(Sizes.Touch)
            .performClick()
        assertEquals(listOf("back"), done)
    }

    @Test
    fun theFirstPageHasNoWayBack() {
        part.show { PageFrame("The title") {} }
        part.compose.onNodeWithContentDescription("Back").assertDoesNotExist()
    }

    @Test
    fun aLongPageScrollsToItsEnd() {
        part.show { PageFrame("The title") { items(200) { Text("Entry $it") } } }
        part.compose.onNodeWithText("Entry 199").assertDoesNotExist()
        part.compose.onNode(hasScrollAction()).performScrollToNode(hasText("Entry 199"))
        part.compose.onNodeWithText("Entry 199").assertIsDisplayed()
    }

    @Composable
    private fun Question() = Confirm("Delete it?", "It is gone for good.", "Delete it", "Keep it", { done += "yes" }, { done += "no" })

    private fun isButton() = SemanticsMatcher.keyIsDefined(SemanticsProperties.Role)

    private fun isSaid(mode: LiveRegionMode) = SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, mode)
}
