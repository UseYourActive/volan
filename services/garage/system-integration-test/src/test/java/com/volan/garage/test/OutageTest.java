package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.lessThan;

import com.volan.garage.generated.contract.garage.v1.model.CarDetails;
import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Breaks parts of the local environment on purpose. Never point it at another one. */
@Tag("outage")
class OutageTest {

  @Test
  void whileTheQueuesAreAwayMembersNoticeNothingAndNoEventOfACarIsLost() throws Exception {
    final UUID carId;
    compose("pause", "aws");
    try {
      carId = Cars.added("anna").getCarId();
      Cars.change("anna", carId, new CarDetails().name("Old van")).then().statusCode(200);
      Cars.archive("anna", carId).then().statusCode(200);
    } finally {
      compose("unpause", "aws");
    }

    assertThat(Queues.waitForEvents(carId, 3))
        .containsExactly("CarAdded", "CarChanged", "CarArchived");
  }

  @Test
  void anEventOfACarSurvivesTheDeathOfTheService() throws Exception {
    final UUID carId;
    compose("pause", "aws");
    try {
      carId = Cars.added("anna").getCarId();
      compose("kill", "app");
    } finally {
      compose("unpause", "aws");
    }
    compose("up", "--detach", "--wait", "--no-deps", "app");

    assertThat(Queues.waitForEvents(carId, 1)).containsExactly("CarAdded");
  }

  /** A service that has just started has no keys yet, so it asks the sign-in for them. */
  @Test
  void whileTheSignInIsAwayAMemberIsToldSoQuicklyAndIsNotSignedOut() throws Exception {
    compose("restart", "app");
    compose("up", "--detach", "--wait", "--no-deps", "app");
    compose("pause", "others");
    try {
      Cars.member("anna")
          .get(Cars.PATH)
          .then()
          .statusCode(503)
          .header("Retry-After", "10")
          .body("code", equalTo("SYSTEM_UNAVAILABLE"))
          .time(lessThan(4000L));
    } finally {
      compose("unpause", "others");
    }

    await()
        .atMost(Duration.ofSeconds(10))
        .until(() -> Cars.member("anna").get(Cars.PATH).statusCode() == 200);
  }

  private static void compose(final String... args) throws IOException, InterruptedException {
    final List<String> command =
        new ArrayList<>(List.of("docker", "compose", "-f", "../localdeployment/compose.yaml"));
    command.addAll(List.of(args));
    final Process process = new ProcessBuilder(command).inheritIO().start();
    if (!process.waitFor(3, TimeUnit.MINUTES) || process.exitValue() != 0) {
      process.destroy();
      throw new IllegalStateException("Failed: " + String.join(" ", command));
    }
  }
}
