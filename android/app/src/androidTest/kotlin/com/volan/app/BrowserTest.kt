package com.volan.app

import android.content.Intent
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Test

/** The whole way through a real browser, with the played sign-in that `tools/emulator.mjs` starts on the computer. */
class BrowserTest {
    private val phone = InstrumentationRegistry.getInstrumentation()

    @Test
    fun aPersonSignsInThroughTheBrowserAndSignsOut() {
        val app = phone.targetContext
        phone.startActivitySync(
            app.packageManager.getLaunchIntentForPackage(app.packageName)!!.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TASK),
        )
        phone.write("http://127.0.0.1:8000")
        phone.press("Connect")
        phone.press("Sign in")
        phone.press("Anna Schmidt", inApp = BROWSER)
        phone.assertShows("You are signed in")
        phone.assertShows("Anna Schmidt")

        phone.press("Sign out")
        phone.assertShows("You are signed out.")
    }

    private companion object {
        /** The browser of the image. */
        const val BROWSER = "org.chromium.webview_shell"
    }
}
