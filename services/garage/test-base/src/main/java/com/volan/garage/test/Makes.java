package com.volan.garage.test;

import io.restassured.response.Response;

/** How members ask for the makes and models a car can have. */
public final class Makes {

  public static final String PATH = "/garage/v1/makes";

  private Makes() {}

  public static String modelsOf(final String makeKey) {
    return PATH + "/" + makeKey + "/models";
  }

  public static Response list(final String name) {
    return Client.signedIn(name).get(PATH);
  }

  public static Response models(final String name, final String makeKey) {
    return Client.signedIn(name).get(modelsOf(makeKey));
  }
}
