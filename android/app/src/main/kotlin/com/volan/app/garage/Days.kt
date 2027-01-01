package com.volan.app.garage

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset

/** Papers end by the calendar of Bulgaria, wherever the phone is. */
private val CALENDAR = ZoneId.of("Europe/Sofia")

/** Up to this many days before its end, a paper stands out. */
const val SOON_DAYS = 30L

/** Which day it is, and how long it stays that day. */
class Days(
    private val clock: Clock = Clock.systemUTC(),
) {
    fun today(): LocalDate = dayOf(clock.instant())

    /** The newest year a car can have: next year, in UTC like the service, so that both change at the same moment. */
    fun lastYearOfACar(): Int = clock.instant().atZone(ZoneOffset.UTC).year + 1

    /** On the day of the change to summer time it is an hour less. */
    fun untilTomorrow(): Duration = Duration.between(clock.instant(), today().plusDays(1).atStartOfDay(CALENDAR).toInstant())
}

/** Zero on the last day, and less after it. */
fun Paper.daysLeft(today: LocalDate): Int = (dueOn - today.toEpochDay()).toInt()

val Paper.lastDay: LocalDate get() = LocalDate.ofEpochDay(dueOn)

/** The day of a [moment] in the same calendar. */
fun dayOf(moment: Instant): LocalDate = moment.atZone(CALENDAR).toLocalDate()
