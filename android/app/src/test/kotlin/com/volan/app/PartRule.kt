package com.volan.app

import android.content.ComponentName
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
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
