package com.volan.garage.bm.reminder.entity;

import java.time.Instant;

/**
 * A time before a deadline that is on for a person.
 *
 * @param days so many days before the deadline
 * @param onSince null when it was on from the beginning
 */
public record ReminderTimeBE(int days, Instant onSince) {}
