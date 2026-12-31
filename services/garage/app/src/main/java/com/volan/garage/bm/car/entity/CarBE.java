package com.volan.garage.bm.car.entity;

import java.time.Instant;
import java.util.UUID;

/** A car. It belongs to one person. */
public record CarBE(UUID id, String ownerId, CarDetailsDO details, Instant createdAt) {

  public CarBE with(final CarDetailsDO changed) {
    return new CarBE(id, ownerId, changed, createdAt);
  }
}
