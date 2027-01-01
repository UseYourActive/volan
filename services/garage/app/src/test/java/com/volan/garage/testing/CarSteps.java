package com.volan.garage.testing;

import static io.restassured.RestAssured.given;

import com.volan.commons.test.TestIdentity;
import com.volan.testdata.NewCar;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/** What people do with their cars in the tests, in their words. */
public final class CarSteps {

  public static final String CARS = "/garage/v1/cars";

  private CarSteps() {}

  public static RequestSpecification member(final String subject) {
    return given().auth().oauth2(TestIdentity.token(subject, "member"));
  }

  /**
   * @param plate null leaves the field out
   */
  public static ValidatableResponse add(
      final RequestSpecification who, final String key, final String name, final String plate) {
    final Map<String, Object> car = new HashMap<>(Map.of("name", name));
    if (plate != null) {
      car.put("plate", plate);
    }
    return add(who, key, car);
  }

  public static ValidatableResponse add(
      final RequestSpecification who, final String key, final Map<String, ?> car) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body(car)
        .post(CARS)
        .then();
  }

  /** A car of the generator; what its owner does not say is left out. */
  public static ValidatableResponse add(final RequestSpecification who, final NewCar car) {
    final Map<String, Object> details = new HashMap<>();
    details.put("name", car.name());
    details.put("plate", car.plate());
    details.put("make", car.make());
    details.put("model", car.model());
    details.put("year", car.year());
    details.put("fuel", car.fuel());
    details.values().removeIf(Objects::isNull);
    return add(who, car.key().toString(), details);
  }

  public static String addedCar(final String subject, final String key) {
    return add(member(subject), key, "Family car", "TEST 001")
        .statusCode(201)
        .extract()
        .path("carId");
  }

  /** What the answer about a car says of its make and model, and nothing that is absent. */
  public static Map<String, Object> makeAndModel(final ValidatableResponse answer) {
    final Map<String, Object> shown =
        new HashMap<>(answer.extract().<Map<String, Object>>path("$"));
    shown.keySet().retainAll(Set.of("makeKey", "make", "modelKey", "model"));
    return shown;
  }

  /** The answer about a car as the client sends it back. */
  public static Map<String, Object> detailsIn(final ValidatableResponse answer) {
    final Map<String, Object> shown =
        new HashMap<>(answer.extract().<Map<String, Object>>path("$"));
    shown.keySet().removeAll(Set.of("carId", "createdAt", "archivedAt", "photoId", "access"));
    return shown;
  }

  public static ValidatableResponse open(final RequestSpecification who, final Object carId) {
    return who.get(CARS + "/" + carId).then();
  }

  public static ValidatableResponse change(
      final RequestSpecification who, final Object carId, final Map<String, ?> car) {
    return who.contentType(ContentType.JSON).body(car).put(CARS + "/" + carId).then();
  }

  public static ValidatableResponse archive(final RequestSpecification who, final Object carId) {
    return who.put(CARS + "/" + carId + "/archive").then();
  }

  public static ValidatableResponse restore(final RequestSpecification who, final Object carId) {
    return who.delete(CARS + "/" + carId + "/archive").then();
  }

  public static ValidatableResponse list(final RequestSpecification who) {
    return who.get(CARS).then().statusCode(200);
  }

  public static ValidatableResponse listArchived(final RequestSpecification who) {
    return who.get(CARS + "?archived=true").then().statusCode(200);
  }
}
