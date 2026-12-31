package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.Deadlines;

/** How members ask what ends next, as a client of the running service does it. */
public final class CarDeadlines {

  public static final String PATH = "/garage/v1/deadlines";

  private CarDeadlines() {}

  public static Deadlines get(final String name) {
    return Cars.member(name).get(PATH).then().statusCode(200).extract().as(Deadlines.class);
  }
}
