package com.volan.app

import android.app.Instrumentation
import android.os.Bundle
import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import org.junit.Assert.assertTrue

private const val PATIENCE_MS = 20_000L
private const val LOOK_AGAIN_MS = 200L

/** Looks at the app from outside, as a person does, because the shrunk build has no names left to call. */
fun Instrumentation.assertShows(text: String) =
    waitFor("\"$text\" is not on the screen") {
        it.isVisibleToUser &&
            it.text?.toString() == text
    }

/** Presses what has this text, also in another app such as the browser. */
fun Instrumentation.press(
    text: String,
    inApp: String = targetContext.packageName,
) = waitFor("\"$text\" cannot be pressed", inApp) { node ->
    node.isVisibleToUser && node.text?.toString() == text && node.pressable()?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true
}

/** Writes into the only field of the page. */
fun Instrumentation.write(text: String) =
    waitFor("There is no field to write into") {
        val written = Bundle().apply { putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text) }
        it.isEditable && it.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, written)
    }

/** The text of a button lies inside of what can be pressed. */
private fun AccessibilityNodeInfo.pressable() = generateSequence(this) { it.parent }.firstOrNull { it.isClickable }?.takeIf { it.isEnabled }

private fun Instrumentation.waitFor(
    otherwise: String,
    inApp: String = targetContext.packageName,
    isIt: (AccessibilityNodeInfo) -> Boolean,
) {
    val end = SystemClock.uptimeMillis() + PATIENCE_MS
    var there = false
    while (!there && SystemClock.uptimeMillis() < end) {
        there = uiAutomation.rootInActiveWindow?.has { it.packageName == inApp && isIt(it) } == true
        if (!there) SystemClock.sleep(LOOK_AGAIN_MS)
    }
    assertTrue("$otherwise after $PATIENCE_MS ms", there)
}

/** Compose does not answer Android's own search for a text, so this one looks at every part of the screen. */
private fun AccessibilityNodeInfo.has(isIt: (AccessibilityNodeInfo) -> Boolean): Boolean =
    isIt(this) || (0 until childCount).any { getChild(it)?.has(isIt) == true }
