package com.volan.garage.bm.reminder.entity;

import java.util.List;

/**
 * The choice of a person, in days before a deadline, the largest first.
 *
 * @param offered every time that can be chosen
 * @param daysBefore those that are on
 */
public record ReminderTimesDO(List<Integer> offered, List<Integer> daysBefore) {}
