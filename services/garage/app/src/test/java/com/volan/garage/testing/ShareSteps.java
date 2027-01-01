package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.member;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.Map;
import java.util.UUID;

/** How people share a car in the tests. */
public final class ShareSteps {

  public static final String SHARED_CARS = "/garage/v1/shared-cars";

  private ShareSteps() {}

  /** What the owner keeps and sends after making a code. */
  public record Made(String shareId, String code) {}

  public static ValidatableResponse share(
      final RequestSpecification who, final Object carId, final String key, final Map<?, ?> what) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body(what)
        .post(path(carId))
        .then();
  }

  /** The owner makes a code to look only. */
  public static Made made(final String owner, final Object carId, final String name) {
    final var answer =
        share(member(owner), carId, UUID.randomUUID().toString(), details(name, "READ"))
            .statusCode(201)
            .extract();
    return new Made(answer.path("share.shareId"), answer.path("code"));
  }

  /** The owner shares the car and the person takes it over. */
  public static Made shared(
      final String owner, final Object carId, final String person, final String right) {
    final var answer =
        share(member(owner), carId, UUID.randomUUID().toString(), details("Somebody", right))
            .statusCode(201)
            .extract();
    takeOver(member(person), answer.path("code")).statusCode(201);
    return new Made(answer.path("share.shareId"), answer.path("code"));
  }

  public static Map<String, String> details(final String name, final String right) {
    return Map.of("name", name, "right", right);
  }

  public static ValidatableResponse list(final RequestSpecification who, final Object carId) {
    return who.get(path(carId)).then();
  }

  public static ValidatableResponse change(
      final RequestSpecification who,
      final Object carId,
      final Object shareId,
      final Map<?, ?> what) {
    return who.contentType(ContentType.JSON).body(what).put(path(carId) + "/" + shareId).then();
  }

  public static ValidatableResponse end(
      final RequestSpecification who, final Object carId, final Object shareId) {
    return who.delete(path(carId) + "/" + shareId).then();
  }

  public static ValidatableResponse takeOver(final RequestSpecification who, final String code) {
    return who.contentType(ContentType.JSON).body(Map.of("code", code)).post(SHARED_CARS).then();
  }

  public static ValidatableResponse leave(final RequestSpecification who, final Object carId) {
    return who.delete(SHARED_CARS + "/" + carId).then();
  }

  public static String path(final Object carId) {
    return CarSteps.CARS + "/" + carId + "/shares";
  }
}
