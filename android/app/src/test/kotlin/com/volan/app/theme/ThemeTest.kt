package com.volan.app.theme

import androidx.compose.material3.ColorScheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.toArgb
import com.volan.app.R
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.io.File

/** The app and the web client are one look. The web client writes the list of its colours (web/tools/web/theme.mjs). */
@RunWith(RobolectricTestRunner::class)
class ThemeTest {
    private val web = JSONObject(File("../../web/src/theme-colours.json").readText())
    private val light = rolesOf(LightColours)
    private val dark = rolesOf(DarkColours)

    @Test
    fun everyRoleHasTheColourOfTheWebClient() {
        assertTrue("Only ${light.size} roles found: does ColorScheme still have a getter for each?", light.size > 40)
        for ((mode, roles) in mapOf("light" to light, "dark" to dark)) {
            assertEquals(mode, roles.mapValues { (role, _) -> web.optJSONObject(role)?.getString(mode) }, roles.mapValues { hex(it.value) })
        }
    }

    @Test
    fun theWindowHasTheGroundBeforeTheFirstPage() {
        for ((qualifier, scheme) in mapOf("+notnight" to LightColours, "+night" to DarkColours)) {
            RuntimeEnvironment.setQualifiers(qualifier)
            assertEquals(qualifier, scheme.surface.toArgb(), RuntimeEnvironment.getApplication().getColor(R.color.ground))
        }
    }

    @Test
    fun textCanBeReadOnItsBackground() {
        for ((mode, roles) in mapOf("light" to light, "dark" to dark)) {
            for ((pairs, least) in listOf(PAIRS to LEAST_CONTRAST, LARGE_PAIRS to LEAST_CONTRAST_OF_LARGE_TEXT)) {
                for ((text, background) in pairs) {
                    val contrast = contrast(roles.getValue(text), roles.getValue(background))
                    assertTrue("$mode: $text on $background has only $contrast:1", contrast >= least)
                }
            }
        }
    }

    @Test
    fun theContrastIsCalculatedAsTheStandardSays() {
        assertEquals(21.0, contrast(Color.Black, Color.White), 0.001)
        assertEquals(1.0, contrast(Color.White, Color.White), 0.001)
        // The lightest grey on white that is still allowed, and the next one
        assertTrue(contrast(Color(0xFF767676), Color.White) >= LEAST_CONTRAST)
        assertTrue(contrast(Color(0xFF777777), Color.White) < LEAST_CONTRAST)
    }

    @Test
    fun everyRoleThatThePagesNameIsInThePairs() {
        val sources = File("src/main/kotlin").walk().filter { it.extension == "kt" }.map { it.readText() }
        val named = sources.flatMap { NAMED.findAll(it) }.map { kebab(it.groupValues[1]) }.toSet()
        assertTrue("No page names a role, or this test no longer finds them", named.isNotEmpty())
        assertEquals("Add the pair to PAIRS", emptySet<String>(), named - PAIRS.flatMap { it.toList() }.toSet() - NO_TEXT)
    }

    /** By reflection, so that a role that a new version of Material adds is compared too. */
    private fun rolesOf(scheme: ColorScheme) =
        ColorScheme::class.java.methods
            .filter { it.name.startsWith("get") && it.parameterCount == 0 && it.returnType == Long::class.java }
            .associate { kebab(it.name.removePrefix("get").substringBefore('-')) to Color((it.invoke(scheme) as Long).toULong()) }

    private fun kebab(name: String) = name.replace(Regex("(?<=.)([A-Z])"), "-$1").lowercase()

    private fun hex(color: Color) = "#%06x".format(color.toArgb() and 0xFFFFFF)

    /** https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
    private fun contrast(
        a: Color,
        b: Color,
    ): Double {
        val (dark, light) = listOf(a.luminance() + 0.05, b.luminance() + 0.05).sorted()
        return light / dark
    }

    private companion object {
        const val LEAST_CONTRAST = 4.5
        const val LEAST_CONTRAST_OF_LARGE_TEXT = 3.0
        val NAMED = Regex("""\bcolorScheme\s*\.\s*(\w+)""")

        /** Every text and the background it stands on, also those that a part of Material chooses by itself. */
        val PAIRS =
            listOf(
                // The page, and a link or a small button on it. The accent is too weak for text of this size
                "on-surface" to "surface",
                "on-surface-variant" to "surface",
                // Reading again: the circle that turns
                "on-surface" to "surface-container",
                // The main button
                "on-primary" to "primary",
                // A question: its title, its text, "no"
                "on-surface" to "surface-container-high",
                "on-surface-variant" to "surface-container-high",
                // Marked text
                "on-surface" to "outline-variant",
                // A problem, with "Try again"
                "on-error-container" to "error-container",
            )

        /** Text from 24 px on (D2.3 of the web client): only the one large number of what ended or ends soon. */
        val LARGE_PAIRS = listOf("primary" to "surface")

        /** Roles that only draw a line. */
        val NO_TEXT = setOf("outline", "outline-variant")
    }
}
