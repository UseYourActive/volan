package com.volan.app

import android.os.SystemClock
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
            val found = phone.uiAutomation.rootInActiveWindow?.findAccessibilityNodeInfosByText(text)
            if (found.orEmpty().any { it.isVisibleToUser && it.packageName == phone.targetContext.packageName }) return true
            SystemClock.sleep(LOOK_AGAIN_MS)
        }
        return false
    }

    private companion object {
        const val PATIENCE_MS = 20_000L
        const val LOOK_AGAIN_MS = 200L
    }
}
