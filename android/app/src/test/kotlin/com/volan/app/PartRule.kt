package com.volan.app

import android.content.ComponentName
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import com.volan.app.theme.AppTheme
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
