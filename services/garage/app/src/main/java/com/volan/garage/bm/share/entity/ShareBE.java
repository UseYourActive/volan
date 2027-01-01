package com.volan.garage.bm.share.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * A code that waits for somebody, or a person who has the car.
 *
 * @param expiresAt from this moment on the code does not work
 * @param takenAt when the person took the car over; null while the code waits
 */
public record ShareBE(
    UUID id, UUID carId, ShareDetailsDO details, Instant expiresAt, Instant takenAt) {

  public boolean isWaiting() {
    return takenAt == null;
  }
}
