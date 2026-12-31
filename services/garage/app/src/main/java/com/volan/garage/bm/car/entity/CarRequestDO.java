package com.volan.garage.bm.car.entity;

/** The wish to add a car. */
public record CarRequestDO(String ownerId, String idempotencyKey, CarDetailsDO details) {

  /** The same content, so a repeated click and not another car with a reused key. */
  public boolean asksFor(final CarBE car) {
    return details.equals(car.details());
  }
}
