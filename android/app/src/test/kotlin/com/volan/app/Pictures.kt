package com.volan.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.text.TextLayoutResult
import com.github.takahirom.roborazzi.ExperimentalRoborazziApi
import com.github.takahirom.roborazzi.captureScreenRoboImage
import com.volan.app.theme.Sizes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.rules.TestRule
import org.robolectric.RuntimeEnvironment

/** How a part or page is looked at. All of them on a phone that is 390 dp wide. */
enum class Look(
    val language: String = "en",
    val night: Boolean = false,
    val letters: Float = 1f,
) {
    LIGHT,
    DARK(night = true),
    BULGARIAN(language = "bg"),
    LARGE(letters = 2f),

    /** Bulgarian words are longer, so a text is cut off here first. */
    LARGE_BULGARIAN(language = "bg", letters = 2f),
}

/**
 * Takes the pictures into `app/build/pictures`: `<name>-<look>.png`.
 *
 * @param height of the phone in dp. A page that scrolls needs a higher one, so that all of it is in the picture and is checked
 */
class Pictures(
    private val look: Look,
    private val height: Int = 844,
    val part: PartRule =
        PartRule {
            RuntimeEnvironment.setQualifiers("+${look.language}-w390dp-h${height}dp-${if (look.night) "night" else "notnight"}-xhdpi")
            RuntimeEnvironment.setFontScale(look.letters)
        },
) : TestRule by part {
    /** A text for the picture. The texts of the app itself come from its resources. */
    fun say(
        english: String,
        bulgarian: String,
    ) = if (look.language == "bg") bulgarian else english

    fun ofPart(
        name: String,
        content: @Composable () -> Unit,
    ) = ofPage(name) { Surface(Modifier.fillMaxSize()) { Box(Modifier.padding(Sizes.Space2)) { content() } } }

    /** @param before what a person does before the picture, such as opening a list */
    @OptIn(ExperimentalRoborazziApi::class)
    fun ofPage(
        name: String,
        before: () -> Unit = {},
        content: @Composable () -> Unit,
    ) {
        part.show(content)
        before()
        part.compose.waitForIdle()
        captureScreenRoboImage("build/pictures/$name-${look.name.lowercase().replace('_', '-')}.png")
        assertEquals("These texts are cut off", emptyList<String>(), textsCutOff())
        assertEquals("A Bulgarian date ends with a full stop, so none follows it", emptyList<String>(), texts().filter { ".." in it })
    }

    /** The texts on the screen that a person cannot read to their end. */
    fun textsCutOff() = nodes().filter(::isCutOff).map(::textOf)

    private fun texts() = nodes().map(::textOf)

    private fun textOf(node: SemanticsNode) = layoutOf(node).layoutInput.text.text

    private fun nodes(): List<SemanticsNode> {
        val texts = part.compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
        val nodes = texts.fetchSemanticsNodes()
        assertTrue("No text in the picture, or this check no longer finds them", nodes.isNotEmpty())
        return nodes
    }

    /** Cut off by its own size, or by what it stands in. `hasVisualOverflow` cannot be used: it is also true for a short line. */
    private fun isCutOff(node: SemanticsNode): Boolean {
        val layout = layoutOf(node)
        val lines = 0 until layout.lineCount
        val visible = node.boundsInRoot
        return layout.didOverflowHeight ||
            lines.any { layout.isLineEllipsized(it) || layout.getLineRight(it) - layout.getLineLeft(it) > layout.size.width + 1 } ||
            visible.width < node.size.width - 1 ||
            visible.height < node.size.height - 1
    }

    private fun layoutOf(node: SemanticsNode): TextLayoutResult {
        val found = mutableListOf<TextLayoutResult>()
        assertTrue(node.config[SemanticsActions.GetTextLayoutResult].action!!(found))
        return found.single()
    }
}
