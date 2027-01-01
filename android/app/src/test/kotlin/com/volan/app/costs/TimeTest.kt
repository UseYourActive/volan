package com.volan.app.costs

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate

/** The same days as the web client asks for (`costs-of-car.spec.ts`). */
class TimeTest {
    @Test
    fun theDaysToAskFor() {
        val cases =
            listOf(
                listOf(Time.MONTHS, "2027-01-15", "2026-02-01", "2027-01-15"),
                listOf(Time.MONTHS, "2026-12-31", "2026-01-01", "2026-12-31"),
                listOf(Time.MONTHS, "2028-02-29", "2027-03-01", "2028-02-29"),
                listOf(Time.THIS_YEAR, "2027-01-15", "2027-01-01", "2027-12-31"),
                listOf(Time.LAST_YEAR, "2027-01-15", "2026-01-01", "2026-12-31"),
                listOf(Time.EVERYTHING, "2027-01-15", "1978-01-01", "2027-12-31"),
            )
        for ((time, today, from, to) in cases) {
            val (first, last) = (time as Time).days(LocalDate.parse("$today"))
            assertEquals("$time on $today", listOf(from, to), listOf("$first", "$last"))
        }
    }
}
