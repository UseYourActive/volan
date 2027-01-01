package com.volan.garage.bm.car.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CarRequestDOTest {

  private static final CarDetailsDO FULL =
      new CarDetailsDO(
          "Family car", "TEST 001", "toyota", "Toyota", "corolla", "Corolla", 2015, Fuel.PETROL);

  @Test
  void theSameContentIsTheSameCar() {
    assertThat(asksForTheFullCar("Family car", " test 001", "Toyota ", "Corolla", 2015, "PETROL"))
        .isTrue();
  }

  @ParameterizedTest
  @CsvSource({
    "Old van, TEST 001, Toyota, Corolla, 2015, PETROL",
    "Family car, TEST 002, Toyota, Corolla, 2015, PETROL",
    "Family car, , Toyota, Corolla, 2015, PETROL",
    "Family car, TEST 001, Honda, Corolla, 2015, PETROL",
    "Family car, TEST 001, Toyota, Yaris, 2015, PETROL",
    "Family car, TEST 001, Toyota, Corolla, 2016, PETROL",
    "Family car, TEST 001, Toyota, Corolla, , PETROL",
    "Family car, TEST 001, Toyota, Corolla, 2015, LPG"
  })
  void oneOtherFieldIsAnotherCar(
      final String name,
      final String plate,
      final String make,
      final String model,
      final Integer year,
      final String fuel) {
    assertThat(asksForTheFullCar(name, plate, make, model, year, fuel)).isFalse();
  }

  private static boolean asksForTheFullCar(
      final String name,
      final String plate,
      final String make,
      final String model,
      final Integer year,
      final String fuel) {
    final var details =
        new CarDetailsDO(name, plate, "toyota", make, "corolla", model, year, Fuel.valueOf(fuel));
    return new CarRequestDO("anna", "click-0001", details)
        .asksFor(new CarBE(UUID.randomUUID(), "anna", FULL, Instant.EPOCH, null));
  }
}
