package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** How people ask in the tests how parking is paid. */
public final class ParkingSteps {

  private ParkingSteps() {}

  public static ValidatableResponse askParking(final RequestSpecification who, final Object carId) {
    return who.get(CARS + "/" + carId + "/parking").then();
  }
}
