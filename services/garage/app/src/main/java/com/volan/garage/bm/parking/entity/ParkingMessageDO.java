package com.volan.garage.bm.parking.entity;

/** Either the text or why there is none; the other one is null. */
public record ParkingMessageDO(String text, ParkingMessageMissing missing) {

  public static ParkingMessageDO of(final String text) {
    return new ParkingMessageDO(text, null);
  }

  public static ParkingMessageDO without(final ParkingMessageMissing reason) {
    return new ParkingMessageDO(null, reason);
  }
}
