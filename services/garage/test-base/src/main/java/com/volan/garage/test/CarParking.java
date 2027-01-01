package com.volan.garage.test;

import io.restassured.response.Response;
import java.util.UUID;

/** How members ask how parking is paid, as a client of the running service does it. */
public final class CarParking {

  private CarParking() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/parking";
  }

  public static Response ask(final String name, final UUID carId) {
    return Cars.member(name).get(path(carId));
  }
}
