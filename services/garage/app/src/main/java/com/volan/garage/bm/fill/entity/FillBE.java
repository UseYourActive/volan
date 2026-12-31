package com.volan.garage.bm.fill.entity;

import java.util.UUID;

/**
 * A fill of a car.
 *
 * @param position grows with every fill that is noted
 */
public record FillBE(UUID id, long position, FillDetailsDO details) {

  public FillPlaceDO place() {
    return new FillPlaceDO(details.filledOn(), details.odometerKm(), position);
  }
}
