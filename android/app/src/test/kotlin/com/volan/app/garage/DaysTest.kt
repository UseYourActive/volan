package com.volan.app.garage

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

/** With a stopped clock. In winter Bulgaria is two hours before UTC, in summer three. */
class DaysTest {
    @Test
    fun aNewDayBeginsAtMidnightInBulgaria() {
        val end = LocalDate.of(2027, 1, 12)
        assertEquals(1, left(end, "2027-01-11T21:59:59Z"))
        assertEquals(0, left(end, "2027-01-11T22:00:00Z"))
        assertEquals(0, left(end, "2027-01-12T21:59:59Z"))
        assertEquals(-1, left(end, "2027-01-12T22:00:00Z"))
    }

    @Test
    fun theChangeToSummerTimeAndBackMakesNoDayMoreOrLess() {
        // On 28 March 2027 the clocks go from 3 to 4, on 31 October 2027 from 4 to 3
        val spring = LocalDate.of(2027, 3, 29)
        assertEquals(1, left(spring, "2027-03-27T22:00:00Z"))
        assertEquals(1, left(spring, "2027-03-28T20:59:59Z"))
        assertEquals(0, left(spring, "2027-03-28T21:00:00Z"))
        val autumn = LocalDate.of(2027, 11, 1)
        assertEquals(1, left(autumn, "2027-10-30T21:00:00Z"))
        assertEquals(1, left(autumn, "2027-10-31T21:59:59Z"))
        assertEquals(0, left(autumn, "2027-10-31T22:00:00Z"))
    }

    @Test
    fun thePageKnowsHowLongItIsStillToday() {
        assertEquals(Duration.ofHours(24), at("2027-01-11T22:00:00Z").untilTomorrow())
        assertEquals(Duration.ofSeconds(1), at("2027-01-11T21:59:59Z").untilTomorrow())
        assertEquals(Duration.ofHours(23), at("2027-03-27T22:00:00Z").untilTomorrow())
        assertEquals(Duration.ofHours(25), at("2027-10-30T21:00:00Z").untilTomorrow())
    }

    private fun at(moment: String) = Days(Clock.fixed(Instant.parse(moment), ZoneOffset.UTC))

    private fun left(
        end: LocalDate,
        moment: String,
    ) = Paper("p", "c", "Family car", "TAX", end.toEpochDay()).daysLeft(at(moment).today())
}
