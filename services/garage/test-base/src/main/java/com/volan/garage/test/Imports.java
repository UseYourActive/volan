package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.ImportRequest;
import io.restassured.response.Response;
import java.util.UUID;

/** Taking over many entries at once, as a client of the running service does it. */
public final class Imports {

  private Imports() {}

  public static Response check(final String name, final UUID carId, final ImportRequest request) {
    return Cars.member(name).body(request).post(Cars.PATH + "/" + carId + "/import-check");
  }

  public static Response add(
      final String name, final UUID carId, final UUID key, final ImportRequest request) {
    return Cars.member(name)
        .header("Idempotency-Key", key.toString())
        .body(request)
        .post(Cars.PATH + "/" + carId + "/imports");
  }
}
