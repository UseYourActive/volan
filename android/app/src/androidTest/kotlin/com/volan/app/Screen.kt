package com.volan.app

import android.app.Instrumentation
import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import org.junit.Assert.assertTrue

private const val PATIENCE_MS = 20_000L
private const val LOOK_AGAIN_MS = 200L

/** Looks at the app from outside, as a person does, because the shrunk build has no names left to call. */
fun Instrumentation.assertShows(text: String) {
    val end = SystemClock.uptimeMillis() + PATIENCE_MS
    var there = false
    while (!there && SystemClock.uptimeMillis() < end) {
        there = uiAutomation.rootInActiveWindow?.shows(text, targetContext.packageName) == true
        if (!there) SystemClock.sleep(LOOK_AGAIN_MS)
    }
    assertTrue("\"$text\" is not on the screen after $PATIENCE_MS ms", there)
}

/** Compose does not answer Android's own search for a text, so this one looks at every part of the screen. */
private fun AccessibilityNodeInfo.shows(
    text: String,
    app: String,
): Boolean =
    (packageName == app && isVisibleToUser && this.text?.toString() == text) ||
        (0 until childCount).any { getChild(it)?.shows(text, app) == true }
