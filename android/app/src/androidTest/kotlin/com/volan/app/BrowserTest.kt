package com.volan.app

import android.content.Context
import android.content.Intent
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.security.KeyStore
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec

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
        phone.assertShows("What ends next")
        phone.assertShows("There is no car in your list. Add one in the browser.")
        phone.assertShows("Anna Schmidt")
        assertTheRefreshTokenIsLockedByThePhone()

        phone.press("Sign out")
        phone.assertShows("You are signed out.")
    }

    /** Only here, because Robolectric has no Android Keystore. The tests run inside the app, so they have its files and its keys. */
    private fun assertTheRefreshTokenIsLockedByThePhone() {
        val stored = phone.targetContext.getSharedPreferences("person", Context.MODE_PRIVATE).getString("token", null)
        assertNotNull("No refresh token is stored", stored)
        val key = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.getKey("refresh-token", null)
        assertNotNull("The key is not in the Android Keystore", key)
        assertNull("The key can be taken out of the phone", key.encoded)
        val bytes = Base64.getDecoder().decode(stored)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, bytes, 0, 12)) }
        // The played sign-in gives UUIDs. Another key would not come this far: GCM refuses it
        val token = String(cipher.doFinal(bytes, 12, bytes.size - 12))
        assertTrue("What was locked is no refresh token", Regex("[0-9a-f-]{36}").matches(token))
    }

    private companion object {
        /** The browser of the image. */
        const val BROWSER = "org.chromium.webview_shell"
    }
}
