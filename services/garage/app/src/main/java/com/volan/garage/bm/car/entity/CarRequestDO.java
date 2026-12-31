package com.volan.garage.bm.car.entity;

import java.util.Objects;

/**
 * What a person says about a new car. The plate is brought into its one form here, so a repeated
 * click is recognised in whatever way it was typed.
 *
 * @param plate null when there is none
 */
public record CarRequestDO(String ownerId, String idempotencyKey, String name, String plate) {

  public CarRequestDO {
    plate = inOneForm(plate);
  }

  /** The same content, so a repeated click and not another car with a reused key. */
  public boolean asksFor(final CarBE car) {
    return name.equals(car.name()) && Objects.equals(plate, car.plate());
  }

  private static String inOneForm(final String typed) {
    if (typed == null || typed.isBlank()) {
      return null;
    }
    // Letter by letter: as a whole text "ß" becomes "SS", and the plate longer than its column.
    return typed
        .strip()
        .codePoints()
        .map(Character::toUpperCase)
        .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
        .toString();
  }
}
