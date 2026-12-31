package com.volan.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.xmlpull.v1.XmlPullParser
import java.io.File

@RunWith(RobolectricTestRunner::class)
class LanguagesTest {
    @Test
    fun theSettingsOfAndroidOfferEnglishAndBulgarian() {
        // The Android plugin makes this list and names it in the manifest
        val manifest = File(System.getProperty("releaseManifest")!!).readText()
        assertTrue("The release does not name its languages", "android:localeConfig=\"@xml/$LIST\"" in manifest)

        val app = RuntimeEnvironment.getApplication()
        val list = app.resources.getXml(app.resources.getIdentifier(LIST, "xml", app.packageName))
        val offered = mutableSetOf<String>()
        while (list.next() != XmlPullParser.END_DOCUMENT) {
            if (list.eventType == XmlPullParser.START_TAG && list.name == "locale") offered += list.getAttributeValue(ANDROID, "name")
        }
        assertEquals(setOf("en", "bg"), offered)
    }

    private companion object {
        const val LIST = "_generated_res_locale_config"
        const val ANDROID = "http://schemas.android.com/apk/res/android"
    }
}
