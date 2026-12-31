package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.FillDetails;
import com.volan.garage.generated.contract.garage.v1.model.FillPage;
import io.restassured.response.Response;
import java.util.UUID;

/** What members do with the fills of a car, as a client of the running service does it. */
public final class Fills {

  private Fills() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/fills";
  }

  public static Response note(
      final String name, final UUID carId, final UUID key, final FillDetails fill) {
    return Cars.member(name).header("Idempotency-Key", key.toString()).body(fill).post(path(carId));
  }

  public static Response change(
      final String name, final UUID carId, final UUID fillId, final FillDetails fill) {
    return Cars.member(name).body(fill).put(path(carId) + "/" + fillId);
  }

  public static Response delete(final String name, final UUID carId, final UUID fillId) {
    return Cars.member(name).delete(path(carId) + "/" + fillId);
  }

  public static Response list(final String name, final UUID carId, final String query) {
    return Cars.member(name).get(path(carId) + query);
  }

  public static FillPage page(final String name, final UUID carId, final String query) {
    return list(name, carId, query).then().statusCode(200).extract().as(FillPage.class);
  }
}
