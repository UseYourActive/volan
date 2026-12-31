package com.volan.garage.bm.phone.entity;

import java.time.Instant;
import java.util.UUID;

/**
 * A phone that a person uses.
 *
 * @param address where Google reaches it; whoever knows it could write to this phone
 */
public record PhoneBE(UUID id, String ownerId, String address, Instant seenAt) {

  /** Without the address, so that it cannot get into a log by accident. */
  @Override
  public String toString() {
    return "PhoneBE[id=" + id + ", seenAt=" + seenAt + "]";
  }
}
