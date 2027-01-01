package com.volan.app.shared

import android.content.Context
import com.volan.app.R
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId

@RunWith(RobolectricTestRunner::class)
class WordsTest {
    @Test
    fun theDaysUntilTheEndInEnglish() {
        phoneIn("en")
        assertEquals("Ends today, on 27 February 2027", days(0))
        assertEquals("Ends tomorrow, on 28 February 2027", days(1))
        assertEquals("Ends in 2 days, on 1 March 2027", days(2))
        assertEquals("Ends in 12 days, on 11 March 2027", days(12))
        assertEquals("Ended yesterday, on 26 February 2027", days(-1))
        assertEquals("Ended 3 days ago, on 24 February 2027", days(-3))
        assertEquals(listOf("Today", "1 day", "12 days", "1 day ago", "3 days ago"), LARGE.map(::large))
    }

    @Test
    fun theDaysUntilTheEndInBulgarian() {
        phoneIn("bg")
        assertEquals("Изтича днес, на 27 февруари 2027 г.", days(0))
        assertEquals("Изтича утре, на 28 февруари 2027 г.", days(1))
        assertEquals("Изтича след 2 дни, на 1 март 2027 г.", days(2))
        assertEquals("Изтича след 12 дни, на 11 март 2027 г.", days(12))
        assertEquals("Изтече вчера, на 26 февруари 2027 г.", days(-1))
        assertEquals("Изтече преди 3 дни, на 24 февруари 2027 г.", days(-3))
        assertEquals(listOf("Днес", "1 ден", "12 дни", "преди 1 ден", "преди 3 дни"), LARGE.map(::large))
    }

    @Test
    fun theTimeOfTheLastReading() {
        val moment = Instant.parse("2026-12-28T16:40:00Z")
        phoneIn("en")
        assertEquals("28 December 2026 at 18:40", app().dateAndTime(moment, SOFIA))
        phoneIn("bg")
        assertEquals("28 декември 2026 г. в 18:40", app().dateAndTime(moment, SOFIA))
    }

    @Test
    fun aNumberOfThingsFollowsTheSecondNumberWhenThereIsOne() {
        phoneIn("en")
        assertEquals("1 car", app().count(R.plurals.cars_all, 1))
        assertEquals("45 cars", app().count(R.plurals.cars_all, 45))
        assertEquals("5 of 43 papers", app().count(R.plurals.papers_shown, 5, of = 43))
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
    fun anAmountIsCutBeforeItsCents() {
        phoneIn("en")
        assertEquals("€1,234" to ".50", app().moneyInParts(123_450))
        phoneIn("bg")
        assertEquals("1234" to ",50 €", app().moneyInParts(123_450).let { (euros, cents) -> euros to cents.replace('\u00A0', ' ') })
    }

    @Test
    fun aMonthItsLetterAndAWholeNumber() {
        val march = YearMonth.of(2026, 3)
        phoneIn("en")
        assertEquals(listOf("March 2026", "M", "8,000"), listOf(app().month(march), app().monthLetter(march), app().wholeNumber(8000)))
        phoneIn("bg")
        assertEquals(
            listOf("март 2026\u00A0г.", "М", "8000"),
            listOf(app().month(march), app().monthLetter(march), app().wholeNumber(8000)),
        )
    }

    @Test
    fun aPhoneInAnotherLanguageGetsEnglishThroughout() {
        phoneIn("ru")
        assertEquals("Ends in 21 days, on 20 March 2027", days(21))
        assertEquals("€12.50", app().money(1250))
    }

    private fun phoneIn(language: String) = RuntimeEnvironment.setQualifiers("+$language")

    private fun app(): Context = RuntimeEnvironment.getApplication()

    private fun days(days: Long) = app().untilTheEnd(TODAY.plusDays(days), TODAY)

    private fun large(days: Int) = app().daysLarge(TODAY.plusDays(days.toLong()), TODAY)

    private companion object {
        val SOFIA: ZoneId = ZoneId.of("Europe/Sofia")
        val LARGE = listOf(0, 1, 12, -1, -3)
        val TODAY: LocalDate = LocalDate.of(2027, 2, 27)
        val AMOUNTS = listOf(0L, 1250, -500, 123_450, 1_234_567)
    }
}
