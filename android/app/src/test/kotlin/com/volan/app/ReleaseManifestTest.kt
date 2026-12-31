package com.volan.app

import org.junit.Assert.assertEquals
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/** Reads the manifest of the release after merging, because a library can add to it. */
class ReleaseManifestTest {
    private val manifest =
        DocumentBuilderFactory
            .newInstance()
            .apply { isNamespaceAware = true }
            .newDocumentBuilder()
            .parse(File(System.getProperty("releaseManifest")!!))
            .documentElement
    private val application = elements("application").single()

    @Test
    fun theDataIsNotCopiedFromThePhone() {
        assertEquals("false", application.android("allowBackup"))
        assertEquals("@xml/data_extraction_rules", application.android("dataExtractionRules"))
    }

    @Test
    fun httpIsNotAllowed() {
        assertEquals("false", application.android("usesCleartextTraffic"))
        // Such a file would win over the line above
        assertEquals("", application.android("networkSecurityConfig"))
    }

    @Test
    fun onlyPermissionsWithAReasonAreAsked() {
        val asked = (elements("uses-permission") + elements("uses-permission-sdk-23")).map { it.android("name") }
        assertEquals(PERMISSIONS.keys, asked.toSet())
    }

    private fun elements(name: String) =
        manifest.getElementsByTagName(name).let { found -> List(found.length) { found.item(it) as Element } }

    private fun Element.android(name: String) = getAttributeNS("http://schemas.android.com/apk/res/android", name)

    private companion object {
        /** Every permission of the release with its reason. */
        val PERMISSIONS =
            mapOf(
                "com.volan.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" to
                    "androidx.core declares it for the app itself, so that no other app can send to its receivers. Nobody is asked.",
            )
    }
}
