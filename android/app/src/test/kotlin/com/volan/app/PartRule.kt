package com.volan.app

import android.content.ComponentName
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import com.volan.app.theme.AppTheme
import com.volan.app.theme.Sizes
import org.junit.Assert.assertTrue
import org.junit.rules.TestRule
import org.junit.runner.Description
import org.junit.runners.model.Statement
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf

/** Shows one part or page in the theme of the app, on a phone that is set up before it starts. */
class PartRule(
    private val setUpPhone: () -> Unit = {},
) : TestRule {
    val compose = createAndroidComposeRule<ComponentActivity>()

    fun show(content: @Composable () -> Unit) = compose.setContent { AppTheme(content) }

    /**
     * The height that the page keeps free for a control, with the room that Material reserves around its buttons. Not
     * `touchBoundsInRoot`: Compose enlarges that to 48 dp for every control, also for a row of 24 dp.
     */
    fun assertHighEnough(
        name: String,
        control: SemanticsNode,
    ) {
        val height = with(compose.density) { control.layoutInfo.height.toDp() }
        assertTrue("$name is $height high", height >= Sizes.Touch)
    }

    /** Checks everything that can be pressed and is fully on the screen, and gives its names. */
    fun checkControls(): List<String> {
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
            assertHighEnough(name, node)
            name
        }
    }

    override fun apply(
        base: Statement,
        description: Description,
    ): Statement {
        val test = compose.apply(base, description)
        return object : Statement() {
            override fun evaluate() {
                // An empty activity for the part. The app itself does not have one
                val app = RuntimeEnvironment.getApplication()
                shadowOf(app.packageManager).addActivityIfNotPresent(ComponentName(app, ComponentActivity::class.java))
                setUpPhone()
                test.evaluate()
            }
        }
    }
}
