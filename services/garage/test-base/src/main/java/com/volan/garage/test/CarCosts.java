package com.volan.garage.test;

import io.restassured.response.Response;
import java.util.UUID;

/** How members ask what a car costs, as a client of the running service does it. */
public final class CarCosts {

  private CarCosts() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/costs";
  }

  public static Response ask(final String name, final UUID carId, final String query) {
    return Cars.member(name).get(path(carId) + query);
  }
}
