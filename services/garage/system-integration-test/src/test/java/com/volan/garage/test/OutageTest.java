package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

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
  void whileTheQueuesAreAwayCustomersNoticeNothingAndNoEventIsLost() throws Exception {
    final UUID orderId;
    compose("pause", "aws");
    try {
      orderId = Orders.placed("anna").getOrderId();
      Orders.customer("anna")
          .post(Orders.PATH + "/" + orderId + "/cancellation")
          .then()
          .statusCode(200);
    } finally {
      compose("unpause", "aws");
    }

    assertThat(Queues.waitForEvents(orderId, 2)).containsExactly("OrderPlaced", "OrderCancelled");
  }

  @Test
  void anEventSurvivesTheDeathOfTheService() throws Exception {
    final UUID orderId;
    compose("pause", "aws");
    try {
      orderId = Orders.placed("anna").getOrderId();
      compose("kill", "app");
    } finally {
      compose("unpause", "aws");
    }
    compose("up", "--detach", "--wait", "--no-deps", "app");

    assertThat(Queues.waitForEvents(orderId, 1)).containsExactly("OrderPlaced");
  }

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

  @Test
  void whenTheCatalogIsAwayTheAnswerComesFastAndLaterItWorksAgain() throws Exception {
    // A service that has just started fetches the keys of the sign-in with the first token, and
    // the stand-in that is paused below has them too.
    Orders.customer("anna").get(Orders.PATH).then().statusCode(200);
    compose("pause", "others");
    try {
      // Until the breaker opens each call waits for the time limit of the client.
      for (int i = 0; i < 4; i++) {
        Orders.place("anna", "TEA-0001", 1).then().statusCode(503);
      }
      final long start = System.nanoTime();
      Orders.place("anna", "TEA-0001", 1).then().statusCode(503);
      assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(1));
    } finally {
      compose("unpause", "others");
    }

    await()
        .atMost(Duration.ofSeconds(40))
        .until(() -> Orders.place("anna", "TEA-0001", 1).statusCode() == 201);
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
