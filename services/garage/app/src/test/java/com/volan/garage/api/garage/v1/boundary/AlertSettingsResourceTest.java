package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.member;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CatalogStandIn;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** As in every environment for now: none of the values of Google is set. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(CatalogStandIn.class)
class AlertSettingsResourceTest {

  static final String ALERT_SETTINGS = "/garage/v1/alert-settings";

  @Test
  void withoutTheSettingsTheServiceRunsAndSaysThatGoogleIsNotSetUp() {
    assertThat(
            member("anna")
                .get(ALERT_SETTINGS)
                .then()
                .statusCode(200)
                .extract()
                .<Map<String, Object>>path("$"))
        .isEqualTo(Map.of("googleSetUp", false));
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    given().get(ALERT_SETTINGS).then().statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberSeesTheSettings(final String role) {
    given()
        .auth()
        .oauth2(TestIdentity.token("eve", role))
        .get(ALERT_SETTINGS)
        .then()
        .statusCode(403);
  }
}
