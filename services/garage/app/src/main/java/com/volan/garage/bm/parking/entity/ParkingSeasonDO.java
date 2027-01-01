package com.volan.garage.bm.parking.entity;

import static java.util.Objects.requireNonNull;

import java.time.MonthDay;

/** A part of each year, both days included. It can go over New Year. */
public record ParkingSeasonDO(MonthDay firstDay, MonthDay lastDay) {

  public ParkingSeasonDO {
    requireNonNull(firstDay, "firstDay");
    requireNonNull(lastDay, "lastDay");
  }
}
