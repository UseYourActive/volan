package com.volan.garage.test;

import static org.hamcrest.Matchers.is;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Runs after every deploy, in production too, so it only reads. */
class SmokeTest {

  /** Only next to the service: the gateway shows this address to nobody. */
  @Test
  @Tag("inside")
  void theServiceIsReady() {
    Orders.nobody().get("/health/ready").then().statusCode(200).body("status", is("UP"));
  }

  @Test
  @Tag("smoke")
  void withoutATokenNobodyGetsIn() {
    Orders.nobody().get(Orders.PATH).then().statusCode(401);
  }
}
