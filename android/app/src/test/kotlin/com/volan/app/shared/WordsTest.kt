package com.volan.app.shared

import android.content.Context
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.LocalDate

@RunWith(RobolectricTestRunner::class)
class WordsTest {
    @Test
    fun theDaysUntilTheEndInEnglish() {
        phoneIn("en")
        assertEquals("ends today", days(0))
        assertEquals("ends in 1 day", days(1))
        assertEquals("ends in 2 days", days(2))
        assertEquals("ends in 12 days", days(12))
        assertEquals("ended 1 day ago", days(-1))
        assertEquals("ended 3 days ago", days(-3))
    }

    @Test
    fun theDaysUntilTheEndInBulgarian() {
        phoneIn("bg")
        assertEquals("изтича днес", days(0))
        assertEquals("изтича след 1 ден", days(1))
        assertEquals("изтича след 2 дни", days(2))
        assertEquals("изтича след 12 дни", days(12))
        assertEquals("изтече преди 1 ден", days(-1))
        assertEquals("изтече преди 3 дни", days(-3))
    }

    /** The numbers are what `Language.money` of the web client gives in a browser. */
    @Test
    fun moneyIsWrittenAsInTheWebClient() {
        phoneIn("en")
        assertEquals(listOf("€0.00", "€12.50", "-€5.00", "€1,234.50", "€12,345.67"), AMOUNTS.map { app().money(it) })
        phoneIn("bg")
        assertEquals(
            listOf("0,00 €", "12,50 €", "-5,00 €", "1234,50 €", "12 345,67 €"),
            AMOUNTS.map { app().money(it).replace('\u00A0', ' ') },
        )
    }

    @Test
    fun aPhoneInAnotherLanguageGetsEnglishThroughout() {
        phoneIn("ru")
        assertEquals("ends in 21 days", days(21))
        assertEquals("€12.50", app().money(1250))
    }

    private fun phoneIn(language: String) = RuntimeEnvironment.setQualifiers("+$language")

    private fun app(): Context = RuntimeEnvironment.getApplication()

    private fun days(days: Long) = app().untilTheEnd(TODAY.plusDays(days), TODAY)

    private companion object {
        val TODAY: LocalDate = LocalDate.of(2027, 2, 27)
        val AMOUNTS = listOf(0L, 1250, -500, 123_450, 1_234_567)
    }
}
