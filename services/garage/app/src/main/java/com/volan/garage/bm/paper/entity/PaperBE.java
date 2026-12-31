package com.volan.garage.bm.paper.entity;

import java.util.UUID;

/**
 * A paper of a car.
 *
 * @param position grows with every paper that is added
 */
public record PaperBE(UUID id, long position, PaperDetailsDO details) {

  public PaperPlaceDO place() {
    return new PaperPlaceDO(details.validUntil(), position);
  }
}
