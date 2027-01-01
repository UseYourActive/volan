package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.Map;

/** What people do when they take over what they kept in another app, in their words. */
public final class ImportSteps {

  private ImportSteps() {}

  public static ValidatableResponse checkFills(
      final RequestSpecification who, final Object carId, final List<Map<String, Object>> fills) {
    return checkBody(who, carId, Map.of("fills", fills));
  }

  public static ValidatableResponse checkBody(
      final RequestSpecification who, final Object carId, final Object body) {
    return who.contentType(ContentType.JSON)
        .body(body)
        .post(CARS + "/" + carId + "/import-check")
        .then();
  }

  public static ValidatableResponse importFills(
      final RequestSpecification who,
      final Object carId,
      final String key,
      final List<Map<String, Object>> fills) {
    return importBody(who, carId, key, Map.of("fills", fills));
  }

  public static ValidatableResponse importBody(
      final RequestSpecification who, final Object carId, final String key, final Object body) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body(body)
        .post(CARS + "/" + carId + "/imports")
        .then();
  }
}
