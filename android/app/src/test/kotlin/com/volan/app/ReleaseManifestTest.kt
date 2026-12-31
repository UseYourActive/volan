package com.volan.app

import org.junit.Assert.assertEquals
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

/** Reads the manifest of the release after merging, because a library can add to it. */
class ReleaseManifestTest {
    private val manifest = read(File(System.getProperty("releaseManifest")!!))
    private val application = manifest.elements("application").single()

    @Test
    fun theDataIsNotCopiedFromThePhone() {
        assertEquals("false", application.android("allowBackup"))
        assertEquals("@xml/data_extraction_rules", application.android("dataExtractionRules"))

        // A kind of copy without a section is fully on, and so is a place that its section does not exclude
        val rules = read(File("src/main/res/xml/data_extraction_rules.xml")).elements("*")
        val excluded =
            rules.filter { it.parentNode.nodeName == "data-extraction-rules" }.associate { section ->
                section.tagName to
                    section.elements("*").map { "${it.tagName} ${it.getAttribute("domain")}${it.getAttribute("path")}" }.toSet()
            }
        val everything = PLACES.map { "exclude $it" }.toSet()
        assertEquals(COPIES.associateWith { everything }, excluded)
    }

    @Test
    fun httpIsNotAllowed() {
        assertEquals("false", application.android("usesCleartextTraffic"))
        // Such a file would win over the line above
        assertEquals("", application.android("networkSecurityConfig"))
    }

    @Test
    fun onlyPermissionsWithAReasonAreAsked() {
        val asked = (manifest.elements("uses-permission") + manifest.elements("uses-permission-sdk-23")).map { it.android("name") }
        assertEquals(PERMISSIONS.keys, asked.toSet())
    }

    private fun read(file: File) =
        DocumentBuilderFactory
            .newInstance()
            .apply { isNamespaceAware = true }
            .newDocumentBuilder()
            .parse(file)
            .documentElement

    private fun Element.elements(name: String) =
        getElementsByTagName(name).let { found -> List(found.length) { found.item(it) as Element } }

    private fun Element.android(name: String) = getAttributeNS("http://schemas.android.com/apk/res/android", name)

    private companion object {
        /** Every way in which Android copies the data of an app, and every place it takes it from. */
        val COPIES = listOf("cloud-backup", "device-transfer", "cross-platform-transfer")
        val PLACES =
            listOf("root", "file", "database", "sharedpref").flatMap { listOf(it, "device_$it") } + "external"

        /** Every permission of the release with its reason. */
        val PERMISSIONS =
            mapOf(
                "android.permission.INTERNET" to "The app gets its data from the services of Volan. Android allows it without asking.",
                "com.volan.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION" to
                    "androidx.core declares it for the app itself, so that no other app can send to its receivers. Nobody is asked.",
            )
    }
}
