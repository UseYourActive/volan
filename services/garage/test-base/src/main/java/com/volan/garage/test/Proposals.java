package com.volan.garage.test;

import io.restassured.response.Response;
import java.util.UUID;

/** How members ask what the rules say about a new paper, and which insurers there are. */
public final class Proposals {

  public static final String INSURERS = "/garage/v1/insurers";

  private Proposals() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/paper-proposal";
  }

  public static Response ask(final String name, final UUID carId, final String query) {
    return Cars.member(name).get(path(carId) + query);
  }

  public static Response insurers(final String name) {
    return Client.signedIn(name).get(INSURERS);
  }
}
