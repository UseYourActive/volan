package com.volan.garage.bm.reminder.entity;

import java.time.LocalDate;

/**
 * A time that is on, as the choice of a step needs it.
 *
 * @param days so many days before the deadline
 * @param onSince the day on which it was switched on; null when it was on from the beginning
 */
public record TimeOnDO(int days, LocalDate onSince) {}
