package com.volan.garage.bm.car.entity;

/** The wish to add a car. */
public record CarRequestDO(String ownerId, String idempotencyKey, CarDetailsDO details) {

  public CarRequestDO with(final CarDetailsDO changed) {
    return new CarRequestDO(ownerId, idempotencyKey, changed);
  }

  /** The same content, so a repeated click and not another car with a reused key. */
  public boolean asksFor(final CarBE car) {
    return details.equals(car.details());
  }
}
