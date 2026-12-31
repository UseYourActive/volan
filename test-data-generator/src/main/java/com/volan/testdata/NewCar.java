package com.volan.testdata;

import java.util.UUID;

/**
 * A car that somebody adds. The key is the one of the click: sending the same car again must not
 * make a second one. Only the name is always there; the other details are null when the owner says
 * nothing about them.
 *
 * @param owner the number of the member it belongs to
 */
public record NewCar(
    UUID key,
    String owner,
    String name,
    String plate,
    String make,
    String model,
    Integer year,
    String fuel) {

  public NewCar withName(final String other) {
    return new NewCar(key, owner, other, plate, make, model, year, fuel);
  }

  public NewCar withPlate(final String other) {
    return new NewCar(key, owner, name, other, make, model, year, fuel);
  }

  public NewCar withMake(final String other) {
    return new NewCar(key, owner, name, plate, other, model, year, fuel);
  }

  public NewCar withModel(final String other) {
    return new NewCar(key, owner, name, plate, make, other, year, fuel);
  }

  public NewCar withYear(final Integer other) {
    return new NewCar(key, owner, name, plate, make, model, other, fuel);
  }

  public NewCar withFuel(final String other) {
    return new NewCar(key, owner, name, plate, make, model, year, other);
  }
}
