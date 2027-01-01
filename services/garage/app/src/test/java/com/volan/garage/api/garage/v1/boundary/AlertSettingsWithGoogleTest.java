package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.member;
import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.GoogleStandIn;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** An environment that has made-up values of Google, under the names of its settings. */
@QuarkusTest
@TestProfile(AlertSettingsWithGoogleTest.WithGoogle.class)
@WithTestResource(TestIdentity.class)
class AlertSettingsWithGoogleTest {

  public static class WithGoogle implements QuarkusTestProfile {
    @Override
    public Map<String, String> getConfigOverrides() {
      return Map.of(
          "FIREBASE_PROJECT_ID", "made-up-project",
          "FIREBASE_APPLICATION_ID", "made-up-application",
          "FIREBASE_API_KEY", "made-up-value",
          "FIREBASE_SENDER_ID", "made-up-sender",
          "FIREBASE_KEY_FILE", GoogleStandIn.keyFile("https://tokens.example").toString());
    }
  }

  @Test
  void theFourValuesOfTheEnvironmentAreAnswered() {
    assertThat(
            member("anna")
                .get(AlertSettingsResourceTest.ALERT_SETTINGS)
                .then()
                .statusCode(200)
                .extract()
                .<Map<String, Object>>path("$"))
        .isEqualTo(
            Map.of(
                "googleSetUp",
                true,
                "firebase",
                Map.of(
                    "projectId", "made-up-project",
                    "applicationId", "made-up-application",
                    "apiKey", "made-up-value",
                    "senderId", "made-up-sender")));
  }
}
