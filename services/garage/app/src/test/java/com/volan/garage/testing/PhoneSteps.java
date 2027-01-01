package com.volan.garage.testing;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.Map;

/** What the app tells about phones in the tests. */
public final class PhoneSteps {

  public static final String PHONES = "/garage/v1/phones";
  public static final String PHONE_MESSAGES = "/garage/v1/phone-messages";

  private PhoneSteps() {}

  public static ValidatableResponse register(
      final RequestSpecification who, final Object phoneId, final String address) {
    return who.contentType(ContentType.JSON)
        .body(Map.of("address", address))
        .put(PHONES + "/" + phoneId)
        .then();
  }

  public static ValidatableResponse choose(final RequestSpecification who, final boolean wanted) {
    return who.contentType(ContentType.JSON)
        .body(Map.of("wanted", wanted))
        .put(PHONE_MESSAGES)
        .then();
  }

  public static ValidatableResponse forget(final RequestSpecification who, final Object phoneId) {
    return who.delete(PHONES + "/" + phoneId).then();
  }
}
