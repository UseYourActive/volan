package com.volan.app.shared

import android.content.Context
import android.content.res.Configuration
import android.icu.number.NumberFormatter
import android.icu.text.DecimalFormatSymbols
import android.icu.util.Currency
import androidx.annotation.PluralsRes
import com.volan.app.R
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

private const val CURRENCY = "EUR"
private const val DIGITS_OF_CENTS = 2
private const val SHORT_MONTH = "LLL"
private const val WHOLE_MONTH = "LLLL"

/** When something ends, as people say it: "Ends today, on …", "Ends in 12 days, on …", "Ended yesterday, on …". */
fun Context.untilTheEnd(
    end: LocalDate,
    today: LocalDate,
): String {
    val days = daysBetween(today, end)
    val words = inTheLanguageOfTheTexts().resources
    val date = date(end)
    return when {
        days == 0 -> words.getString(R.string.ends_today, date)
        days == 1 -> words.getString(R.string.ends_tomorrow, date)
        days == -1 -> words.getString(R.string.ended_yesterday, date)
        days > 0 -> words.getQuantityString(R.plurals.ends_in_days, days, days, date)
        else -> words.getQuantityString(R.plurals.ended_days_ago, -days, -days, date)
    }
}

/** The same as one large number: "12 days", "Today", "3 days ago". "Yesterday" would not fit at twice the size. */
fun Context.daysLarge(
    end: LocalDate,
    today: LocalDate,
): String {
    val days = daysBetween(today, end)
    val words = inTheLanguageOfTheTexts().resources
    return when {
        days == 0 -> words.getString(R.string.today)
        days > 0 -> words.getQuantityString(R.plurals.days, days, days)
        else -> words.getQuantityString(R.plurals.days_ago, -days, -days)
    }
}

/** A [number] of things in the language of the texts; [of] is the second number of a `plurals` that has one. */
fun Context.count(
    @PluralsRes things: Int,
    number: Int,
    of: Int? = null,
): String =
    inTheLanguageOfTheTexts().resources.run {
        if (of == null) getQuantityString(things, number, number) else getQuantityString(things, of, number, of)
    }

/** "28 December 2026" */
fun Context.date(day: LocalDate): String = day.format(DateTimeFormatter.ofPattern(getString(R.string.date_pattern), languageOfTheTexts()))

/** "28 December 2026 at 18:40", by the clock of the phone. */
fun Context.dateAndTime(
    moment: Instant,
    zone: ZoneId = ZoneId.systemDefault(),
): String = moment.atZone(zone).format(DateTimeFormatter.ofPattern(getString(R.string.date_and_time_pattern), languageOfTheTexts()))

/** "Feb", for a line of months. */
fun Context.shortMonth(day: LocalDate): String = day.format(DateTimeFormatter.ofPattern(SHORT_MONTH, languageOfTheTexts())).trimEnd('.')

/** "March 2026" */
fun Context.month(month: YearMonth): String =
    month.format(DateTimeFormatter.ofPattern(getString(R.string.month_pattern), languageOfTheTexts()))

/** "M", the first letter of the month, as it stands below a bar. */
fun Context.monthLetter(month: YearMonth): String =
    month.format(DateTimeFormatter.ofPattern(WHOLE_MONTH, languageOfTheTexts())).take(1).uppercase(languageOfTheTexts())

private fun daysBetween(
    today: LocalDate,
    end: LocalDate,
) = ChronoUnit.DAYS.between(today, end).toInt()

/** An amount in euro, as the web client writes it: "€1,234.50" or "1234,50 €". The services count in cents. */
fun Context.money(cents: Long): String =
    NumberFormatter
        .withLocale(languageOfTheTexts())
        .unit(Currency.getInstance(CURRENCY))
        .format(BigDecimal.valueOf(cents, DIGITS_OF_CENTS))
        .toString()

/** The same words as [money], cut before the cents, so that the euros can be written larger: "€1,234" and ".50". */
fun Context.moneyInParts(cents: Long): Pair<String, String> {
    val whole = money(cents)
    val at = whole.lastIndexOf(DecimalFormatSymbols.getInstance(languageOfTheTexts()).decimalSeparator)
    return whole.take(at) to whole.drop(at)
}

/** A number without decimals, with its digits in groups: "8,000". */
fun Context.wholeNumber(number: Int): String = NumberFormatter.withLocale(languageOfTheTexts()).format(number.toLong()).toString()

/** A phone in a language that the app does not have shows the English texts, so its numbers have to be English too. */
private fun Context.languageOfTheTexts() = Locale.forLanguageTag(getString(R.string.language))

/** Otherwise Android picks between "day" and "days" by the rules of the phone: Russian has "one" also for 21. */
private fun Context.inTheLanguageOfTheTexts(): Context =
    createConfigurationContext(Configuration(resources.configuration).apply { setLocale(languageOfTheTexts()) })
