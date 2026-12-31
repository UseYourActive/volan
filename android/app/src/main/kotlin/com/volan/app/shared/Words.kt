package com.volan.app.shared

import android.content.Context
import android.content.res.Configuration
import android.icu.number.NumberFormatter
import android.icu.util.Currency
import com.volan.app.R
import java.math.BigDecimal
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.abs

private const val CURRENCY = "EUR"
private const val DIGITS_OF_CENTS = 2

/** How far away an [end] is, as people say it: "ends today", "ends in 12 days", "ended 3 days ago". */
fun Context.untilTheEnd(
    end: LocalDate,
    today: LocalDate,
): String {
    val days = ChronoUnit.DAYS.between(today, end).toInt()
    val words = inTheLanguageOfTheTexts().resources
    return when {
        days == 0 -> words.getString(R.string.ends_today)
        days > 0 -> words.getQuantityString(R.plurals.ends_in_days, days, days)
        else -> words.getQuantityString(R.plurals.ended_days_ago, abs(days), abs(days))
    }
}

/** An amount in euro, as the web client writes it: "€1,234.50" or "1234,50 €". The services count in cents. */
fun Context.money(cents: Long): String =
    NumberFormatter
        .withLocale(languageOfTheTexts())
        .unit(Currency.getInstance(CURRENCY))
        .format(BigDecimal.valueOf(cents, DIGITS_OF_CENTS))
        .toString()

/** A phone in a language that the app does not have shows the English texts, so its numbers have to be English too. */
private fun Context.languageOfTheTexts() = Locale.forLanguageTag(getString(R.string.language))

/** Otherwise Android picks between "day" and "days" by the rules of the phone: Russian has "one" also for 21. */
private fun Context.inTheLanguageOfTheTexts(): Context =
    createConfigurationContext(Configuration(resources.configuration).apply { setLocale(languageOfTheTexts()) })
