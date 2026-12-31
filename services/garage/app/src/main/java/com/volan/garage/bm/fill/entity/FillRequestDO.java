package com.volan.garage.bm.fill.entity;

import java.util.UUID;

/** The wish to note a fill. */
public record FillRequestDO(
    UUID carId, String ownerId, String idempotencyKey, FillDetailsDO details) {

  /**
   * The same content, so a repeated click and not another fill with a reused key. A fuel that is
   * left out fits every one: the car may say another since the first click.
   */
  public boolean asksFor(final FillBE fill) {
    return details.withFuelIfMissing(fill.details().fuel()).equals(fill.details());
  }
}
