package com.volan.app.theme

import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.text.TextRunShaper
import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.createFontFamilyResolver
import com.volan.app.R
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment

/** Every text of the app is drawn in the letters that it brings along, and none is too small. */
@RunWith(RobolectricTestRunner::class)
class LettersTest {
    private val styles =
        Typography::class.java.methods
            .filter { it.name.startsWith("get") && it.parameterCount == 0 && it.returnType == TextStyle::class.java }
            .associate { it.name.removePrefix("get") to it.invoke(Letters) as TextStyle }

    @Test
    fun everyStyleHasTheLettersOfTheApp() {
        assertTrue("Only ${styles.size} styles found: does Typography still have a getter for each?", styles.size >= 15)
        val large = styles.filterValues { it.fontFamily == SofiaSansSemiCondensed }.keys
        assertTrue("Only the one large number, not $large", large.isNotEmpty() && large.all { it.startsWith(LARGE_NUMBER) })
        val others = styles.filterKeys { !it.startsWith(LARGE_NUMBER) }.filterValues { it.fontFamily != SofiaSans }
        assertEquals("Not in Sofia Sans", emptySet<String>(), others.keys)
    }

    @Test
    fun noTextIsSmallerThanFourteenAndDigitsHaveEqualWidth() {
        for ((name, style) in styles) {
            assertTrue("$name has ${style.fontSize}", style.fontSize.value >= 14)
            assertEquals(name, "tnum", style.fontFeatureSettings)
        }
    }

    @Test
    fun bulgarianWordsAndTheEuroAreDrawnInTheLettersOfTheApp() {
        val app = RuntimeEnvironment.getApplication()
        for ((family, file) in mapOf(SofiaSans to R.font.sofia_sans, SofiaSansSemiCondensed to R.font.sofia_sans_semi_condensed)) {
            val size = app.resources.openRawResource(file).use { it.readBytes().size }
            for (weight in listOf(FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold)) {
                val typeface = createFontFamilyResolver(app).resolve(family, weight).value as Typeface
                for (text in listOf("Гражданска отговорност", "€", "1 234,56 €", "12 дни")) {
                    assertEquals("$text in $weight", setOf(size), filesThatDraw(text, typeface))
                }
                assertNotEquals("Does this check still see other letters?", setOf(size), filesThatDraw("漢", typeface))
            }
        }
    }

    /** The files whose letters Android really takes for this text, by their size: where one is missing it takes another file. */
    private fun filesThatDraw(
        text: String,
        letters: Typeface,
    ): Set<Int> {
        val paint = Paint().apply { typeface = letters }
        val glyphs = TextRunShaper.shapeTextRun(text, 0, text.length, 0, text.length, 0f, 0f, false, paint)
        return (0 until glyphs.glyphCount()).map { glyphs.getFont(it).buffer.capacity() }.toSet()
    }

    private companion object {
        /** Also the bolder form that Material makes of it. */
        const val LARGE_NUMBER = "DisplayLarge"
    }
}
