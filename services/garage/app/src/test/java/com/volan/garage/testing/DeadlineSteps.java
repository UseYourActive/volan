package com.volan.garage.testing;

import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;

/** How people ask in the tests what ends next. */
public final class DeadlineSteps {

  private DeadlineSteps() {}

  public static ValidatableResponse askDeadlines(final RequestSpecification who) {
    return who.get("/garage/v1/deadlines").then();
  }
}
