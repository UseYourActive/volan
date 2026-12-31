package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.member;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.is;

import com.volan.commons.test.TestIdentity;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** The whole service with signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class InsurerResourceTest {

  private static final String INSURERS = "/garage/v1/insurers";

  @Test
  void aMemberGetsTheNamesAndTheBrowserKeepsThemForAnHour() {
    member("anna")
        .get(INSURERS)
        .then()
        .statusCode(200)
        .header("Cache-Control", "private, max-age=3600")
        .body(
            "$",
            is(
                Map.of(
                    "insurers",
                    List.of(
                        "Алианц България",
                        "Армеец",
                        "Бул Инс",
                        "Булстрад",
                        "Групама",
                        "Дженерали",
                        "ДЗИ",
                        "Евроинс",
                        "Лев Инс",
                        "ОЗК"))));
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    given().get(INSURERS).then().statusCode(401);
  }

  @Test
  void onlyAMemberSeesTheNames() {
    given()
        .auth()
        .oauth2(TestIdentity.token("eve", "customer"))
        .get(INSURERS)
        .then()
        .statusCode(403);
  }
}
