package com.volan.app

import android.content.pm.ApplicationInfo
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextReplacement
import com.volan.app.signin.PlayedVolan
import net.openid.appauth.AuthorizationManagementActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf

private const val PATIENCE_MS = 10_000L

@RunWith(RobolectricTestRunner::class)
class MainActivityTest {
    @get:Rule(order = 0)
    val volan = PlayedVolan()

    @get:Rule(order = 1)
    val app = createAndroidComposeRule<MainActivity>()

    @Test
    fun theAppStartsAndShowsItsName() {
        app.onNodeWithText("Volan").assertIsDisplayed()
    }

    @Test
    fun theTestBuildMayCallHttpAndProposesTheLaptop() {
        app.onNodeWithText("http://127.0.0.1:8000").assertIsDisplayed()
        assertNotEquals(0, app.activity.applicationInfo.flags and ApplicationInfo.FLAG_USES_CLEARTEXT_TRAFFIC)
    }

    @Test
    fun aPersonConnectsAndIsSentToTheBrowser() {
        volan.installBrowser()
        app.onNodeWithText("http://127.0.0.1:8000").performTextReplacement(volan.address)
        app.onNodeWithText("Connect").performClick()
        app.waitUntil(PATIENCE_MS) { app.onAllNodesWithText("Sign in").fetchSemanticsNodes().isNotEmpty() }
        app.onNodeWithText("Sign in").performClick()
        app.waitForIdle()
        val opened = shadowOf(app.activity).nextStartedActivityForResult.intent
        assertEquals(AuthorizationManagementActivity::class.java.name, opened.component!!.className)
    }
}
