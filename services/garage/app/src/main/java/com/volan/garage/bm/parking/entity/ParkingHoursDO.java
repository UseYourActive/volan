package com.volan.garage.bm.parking.entity;

import static java.util.Objects.requireNonNull;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;

/**
 * When a zone costs something. Hours over midnight cannot be said: they close on the same day.
 *
 * @param season null for the whole year
 */
public record ParkingHoursDO(
    List<DayOfWeek> days, LocalTime opensAt, LocalTime closesAt, ParkingSeasonDO season) {

  public ParkingHoursDO {
    days = List.copyOf(requireNonNull(days, "days"));
    requireNonNull(opensAt, "opensAt");
    requireNonNull(closesAt, "closesAt");
  }
}
