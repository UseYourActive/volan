package com.volan.app.costs

import androidx.annotation.StringRes
import com.volan.app.R
import java.time.LocalDate

/** The longest time the service answers for. */
private const val MOST_YEARS = 50
private const val MONTHS_BEFORE = 11L

/** The times a person can choose. Their names are also the keys of the kept answers. */
enum class Time(
    @get:StringRes val word: Int,
) {
    MONTHS(R.string.costs_months),
    THIS_YEAR(R.string.costs_this_year),
    LAST_YEAR(R.string.costs_last_year),
    EVERYTHING(R.string.costs_everything),
    ;

    /** The first and the last day to ask for, as the web client asks. Whole months, so that twelve of them are twelve bars. */
    fun days(today: LocalDate): Pair<LocalDate, LocalDate> {
        fun years(
            first: Int,
            last: Int,
        ) = LocalDate.of(first, 1, 1) to LocalDate.of(last, 12, 31)
        return when (this) {
            MONTHS -> today.withDayOfMonth(1).minusMonths(MONTHS_BEFORE) to today
            THIS_YEAR -> years(today.year, today.year)
            LAST_YEAR -> years(today.year - 1, today.year - 1)
            EVERYTHING -> years(today.year - MOST_YEARS + 1, today.year)
        }
    }
}
