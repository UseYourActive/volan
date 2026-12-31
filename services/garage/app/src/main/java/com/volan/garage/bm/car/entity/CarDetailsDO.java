package com.volan.garage.bm.car.entity;

/**
 * Everything the owner says about a car and may change. The texts are brought into their one form
 * here, so the same content is equal in whatever way it was typed.
 *
 * @param plate null when there is none, like every field after it
 */
public record CarDetailsDO(
    String name, String plate, String make, String model, Integer year, Fuel fuel) {

  public CarDetailsDO {
    plate = inCapitals(withoutSpacesAround(plate));
    make = withoutSpacesAround(make);
    model = withoutSpacesAround(model);
  }

  private static String withoutSpacesAround(final String typed) {
    return typed == null || typed.isBlank() ? null : typed.strip();
  }

  private static String inCapitals(final String typed) {
    if (typed == null) {
      return null;
    }
    // Letter by letter: as a whole text "ß" becomes "SS", and the plate longer than its column.
    return typed
        .codePoints()
        .map(Character::toUpperCase)
        .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
        .toString();
  }
}
