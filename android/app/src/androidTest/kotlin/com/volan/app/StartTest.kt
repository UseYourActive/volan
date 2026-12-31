package com.volan.app

import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertTrue
import org.junit.Test

/** Looks at the app from outside, as a person does, because the shrunk build has no names left to call. */
class StartTest {
    private val phone = InstrumentationRegistry.getInstrumentation()

    @Test
    fun theShrunkAppStartsAndShowsItsName() {
        val app = phone.targetContext
        phone.startActivitySync(app.packageManager.getLaunchIntentForPackage(app.packageName)!!)
        assertTrue("\"Volan\" is not on the screen after $PATIENCE_MS ms", shows("Volan"))
    }

    private fun shows(text: String): Boolean {
        val end = SystemClock.uptimeMillis() + PATIENCE_MS
        while (SystemClock.uptimeMillis() < end) {
            if (phone.uiAutomation.rootInActiveWindow?.shows(text) == true) return true
            SystemClock.sleep(LOOK_AGAIN_MS)
        }
        return false
    }

    /** Compose does not answer Android's own search for a text, so this one looks at every part of the screen. */
    private fun AccessibilityNodeInfo.shows(text: String): Boolean =
        (packageName == phone.targetContext.packageName && isVisibleToUser && this.text?.toString() == text) ||
            (0 until childCount).any { getChild(it)?.shows(text) == true }

    private companion object {
        const val PATIENCE_MS = 20_000L
        const val LOOK_AGAIN_MS = 200L
    }
}
