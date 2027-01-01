package com.volan.garage.bm.parking.entity;

import static java.util.Objects.requireNonNull;

import java.util.List;

/** Made from the file of the cities, so a value that is not there is refused here. */
public record ParkingCityDO(String key, String nameBg, String nameEn, List<ParkingZoneDO> zones) {

  public ParkingCityDO {
    requireNonNull(key, "key");
    requireNonNull(nameBg, "nameBg");
    requireNonNull(nameEn, "nameEn");
    zones = List.copyOf(requireNonNull(zones, "zones"));
  }
}
