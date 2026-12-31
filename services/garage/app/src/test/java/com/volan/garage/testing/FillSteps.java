package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.HashMap;
import java.util.Map;

/** What people do with the fills of their cars in the tests, in their words. */
public final class FillSteps {

  private FillSteps() {}

  public static String fillsOf(final Object carId) {
    return CARS + "/" + carId + "/fills";
  }

  /** A full tank of LPG; tests say what is different with {@link #but}. */
  public static Map<String, Object> full(final String day, final int km, final int amountMilli) {
    return Map.of(
        "filledOn",
        day,
        "odometerKm",
        km,
        "fuel",
        "LPG",
        "amountMilli",
        amountMilli,
        "totalCents",
        4200,
        "full",
        true);
  }

  public static Map<String, Object> notFull(final String day, final int km, final int amountMilli) {
    return but(full(day, km, amountMilli), "full", false);
  }

  /**
   * @param value null leaves the field out
   */
  public static Map<String, Object> but(
      final Map<String, Object> fill, final String field, final Object value) {
    final Map<String, Object> other = new HashMap<>(fill);
    if (value == null) {
      other.remove(field);
    } else {
      other.put(field, value);
    }
    return other;
  }

  public static ValidatableResponse note(
      final RequestSpecification who,
      final Object carId,
      final String key,
      final Map<String, ?> fill) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body(fill)
        .post(fillsOf(carId))
        .then();
  }

  public static ValidatableResponse changeFill(
      final RequestSpecification who,
      final Object carId,
      final Object fillId,
      final Map<String, ?> fill) {
    return who.contentType(ContentType.JSON).body(fill).put(fillsOf(carId) + "/" + fillId).then();
  }

  public static ValidatableResponse deleteFill(
      final RequestSpecification who, final Object carId, final Object fillId) {
    return who.delete(fillsOf(carId) + "/" + fillId).then();
  }

  public static ValidatableResponse listFills(
      final RequestSpecification who, final Object carId, final String query) {
    return who.get(fillsOf(carId) + query).then();
  }
}
