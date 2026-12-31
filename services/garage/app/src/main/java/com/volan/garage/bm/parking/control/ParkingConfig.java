package com.volan.garage.bm.parking.control;

import io.smallrye.config.ConfigMapping;

@ConfigMapping(prefix = "parking")
public interface ParkingConfig {

  /** So many days after it was checked a zone may be out of date. */
  int checkAgainAfterDays();
}
