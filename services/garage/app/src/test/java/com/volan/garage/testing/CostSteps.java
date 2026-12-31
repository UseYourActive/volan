package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** How people ask in the tests what their cars cost. */
public final class CostSteps {

  private CostSteps() {}

  public static ValidatableResponse askCosts(
      final RequestSpecification who, final Object carId, final String query) {
    return who.get(CARS + "/" + carId + "/costs" + query).then();
  }
}
