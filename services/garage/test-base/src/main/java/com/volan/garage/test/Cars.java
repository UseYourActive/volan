package com.volan.garage.test;

import com.fasterxml.jackson.core.type.TypeReference;
import com.volan.garage.generated.contract.garage.v1.model.Car;
import com.volan.garage.generated.contract.garage.v1.model.CarDetails;
import com.volan.testdata.NewCar;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** What members do with their cars, as a client of the running service does it. */
public final class Cars {

  public static final String PATH = "/garage/v1/cars";

  private Cars() {}

  public static RequestSpecification nobody() {
    return Client.nobody();
  }

  public static RequestSpecification member(final String name) {
    return Client.signedIn(name, "member");
  }

  /**
   * A car of the generator, added by this member. It is not sent with the classes of the contract:
   * they could not say a fuel that nobody knows.
   */
  public static Response add(final String name, final NewCar car) {
    final Map<String, Object> details = Client.STRICT.convertValue(car, new TypeReference<>() {});
    details.keySet().removeAll(Set.of("key", "owner"));
    return add(name, car.key(), details);
  }

  public static Response add(final String name, final UUID key, final Object details) {
    return member(name).header("Idempotency-Key", key.toString()).body(details).post(PATH);
  }

  public static Car added(final String name) {
    return add(name, UUID.randomUUID(), new CarDetails().name("Family car").plate("TEST 001"))
        .then()
        .statusCode(201)
        .extract()
        .as(Car.class);
  }

  public static Response open(final String name, final UUID carId) {
    return member(name).get(PATH + "/" + carId);
  }

  public static Car get(final String name, final UUID carId) {
    return open(name, carId).then().statusCode(200).extract().as(Car.class);
  }

  public static Response change(final String name, final UUID carId, final CarDetails details) {
    return member(name).body(details).put(PATH + "/" + carId);
  }

  public static Response archive(final String name, final UUID carId) {
    return member(name).put(PATH + "/" + carId + "/archive");
  }

  public static Response restore(final String name, final UUID carId) {
    return member(name).delete(PATH + "/" + carId + "/archive");
  }
}
