package com.volan.garage.bm.car.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * A car. It belongs to one person.
 *
 * @param archivedAt null while the car is in use
 */
public record CarBE(
    UUID id, String ownerId, CarDetailsDO details, Instant createdAt, Instant archivedAt) {

  public CarBE with(final CarDetailsDO changed) {
    return new CarBE(id, ownerId, changed, createdAt, archivedAt);
  }

  public CarBE archived(final Instant moment) {
    return new CarBE(id, ownerId, details, createdAt, moment);
  }

  public CarBE restored() {
    return new CarBE(id, ownerId, details, createdAt, null);
  }

  public boolean isArchived() {
    return archivedAt != null;
  }
}
