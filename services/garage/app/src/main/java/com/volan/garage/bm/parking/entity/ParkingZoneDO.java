package com.volan.garage.bm.parking.entity;

import static java.util.Objects.requireNonNull;

import java.time.LocalDate;
import java.util.List;

/**
 * Made from the file of the cities, so a value that is not there is refused here.
 *
 * @param priceCents for one message
 * @param mostMinutes null when the city names no longest stay
 * @param hours a day that is in none of them is free
 * @param source the page of the city or its operator
 * @param checkedOn when somebody last compared the zone with its source
 */
public record ParkingZoneDO(
    ParkingZoneKind kind,
    String number,
    int minutesPerMessage,
    int priceCents,
    Integer mostMinutes,
    boolean freeOnHolidays,
    List<ParkingHoursDO> hours,
    String source,
    LocalDate checkedOn) {

  public ParkingZoneDO {
    requireNonNull(kind, "kind");
    requireNonNull(number, "number");
    hours = List.copyOf(requireNonNull(hours, "hours"));
    requireNonNull(source, "source");
    requireNonNull(checkedOn, "checkedOn");
  }
}
