package com.volan.garage.test;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import io.restassured.RestAssured;
import io.restassured.config.ObjectMapperConfig;
import io.restassured.config.RestAssuredConfig;
import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;

/**
 * Calls the running service as a client does. A field that the class of the contract does not have
 * is an error, and what is not known is left out of a request.
 */
final class Client {

  static final ObjectMapper STRICT =
      new ObjectMapper()
          .registerModule(new JavaTimeModule())
          .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
          .setDefaultPropertyInclusion(JsonInclude.Include.NON_NULL);

  private static final String BASE_URL = System.getProperty("baseUrl", "http://127.0.0.1:8080");

  private static final RestAssuredConfig CONFIG =
      RestAssuredConfig.config()
          .objectMapperConfig(
              new ObjectMapperConfig().jackson2ObjectMapperFactory((_, _) -> STRICT));

  private Client() {}

  static RequestSpecification nobody() {
    return RestAssured.given().config(CONFIG).baseUri(BASE_URL).contentType(ContentType.JSON);
  }

  static RequestSpecification signedIn(final String name) {
    return nobody().auth().oauth2(Tokens.of(name));
  }

  static RequestSpecification signedIn(final String name, final String role) {
    return nobody().auth().oauth2(Tokens.of(name, role));
  }
}
