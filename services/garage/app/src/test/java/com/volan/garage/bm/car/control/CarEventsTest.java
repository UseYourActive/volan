package com.volan.garage.bm.car.control;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.change;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.restore;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.volan.commons.messaging.EventsConfig;
import com.volan.commons.messaging.Outbox;
import com.volan.commons.messaging.OutboxSender;
import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.testing.Database;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** What other services can read about a car, without any setting of AWS. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class CarEventsTest {

  private static final Instant NOW = Instant.parse("2026-05-17T10:15:30Z");

  private static final CarDetailsDO RENAMED =
      new CarDetailsDO("Old van", null, null, null, null, null, null, null);

  @Inject Database database;
  @Inject CarBF cars;
  @Inject Outbox outbox;
  @Inject OutboxSender sender;
  @Inject EventsConfig config;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockAt(NOW);
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  @Test
  void anAddedCarGetsItsEventWithANumberWithoutAnythingOfAws() {
    assertThat(config.way()).isEqualTo(EventsConfig.Way.FEED);
    assertThat(config.topicArn()).isEmpty();
    assertThat(config.region()).isEmpty();
    assertThat(config.endpoint()).isEmpty();
    final String car = addedCar("anna", "click-0001");
    assertThat(database.numberedEvents(car)).isEmpty();

    sender.sendWaiting();

    assertThat(database.numberedEvents(car)).containsExactly("CarAdded");
  }

  /** Fails when a change writes its event before it holds the row of the car. */
  @Test
  void twoChangesAtTheSameMomentAreNumberedInTheOrderTheyWereMade() {
    final String car = addedCar("anna", "click-0001");
    final UUID carId = UUID.fromString(car);

    try (ExecutorService people = Executors.newSingleThreadExecutor()) {
      // GIVEN the first one holds the car, and the second one waits for it
      final CompletableFuture<Void> second =
          QuarkusTransaction.requiringNew()
              .call(
                  () -> {
                    cars.getForChange(carId, "anna");
                    final CompletableFuture<Void> archiving =
                        CompletableFuture.runAsync(
                            () -> archive(member("anna"), car).statusCode(200), people);
                    await()
                        .atMost(Duration.ofSeconds(10))
                        .until(
                            () ->
                                QuarkusTransaction.requiringNew()
                                    .call(database::somebodyWaitsForALock));
                    QuarkusTransaction.suspendingExisting().run(sender::sendWaiting);
                    // WHEN the first one is made only now
                    cars.change(carId, "anna", RENAMED);
                    return archiving;
                  });
      second.join();
    }
    sender.sendWaiting();

    // THEN
    assertThat(database.numberedEvents(car))
        .containsExactly("CarAdded", "CarChanged", "CarArchived");
  }

  @Test
  void eventsAboutACarStayAndOthersGoAfter30Days() {
    // GIVEN every event that there is about a car, and a reminder
    final String car = addedCar("anna", "click-0001");
    change(member("anna"), car, Map.of("name", "Old van")).statusCode(200);
    archive(member("anna"), car).statusCode(200);
    restore(member("anna"), car).statusCode(204);
    remind(car);
    sender.sendWaiting();

    stopTheClockAt(NOW.plus(Duration.ofDays(30)));
    sender.removeOldSent();
    assertThat(database.events(car)).contains("ReminderDue").hasSize(5);

    stopTheClockAt(NOW.plus(Duration.ofDays(31)));
    sender.removeOldSent();
    assertThat(database.events(car))
        .containsExactly("CarAdded", "CarChanged", "CarArchived", "CarRestored");

    // One without a number, however old it is
    stopTheClockAt(NOW);
    remind(car);
    stopTheClockAt(NOW.plus(Duration.ofDays(365)));
    sender.removeOldSent();
    assertThat(database.events(car))
        .containsExactly("CarAdded", "CarChanged", "CarArchived", "CarRestored", "ReminderDue");
  }

  @Test
  void aDeletedCarTakesItsEventsAlongAndNoOthers() {
    final String sold = addedCar("anna", "click-0001");
    final String used = addedCar("anna", "click-0002");
    sender.sendWaiting();
    archive(member("anna"), sold).statusCode(200);
    remind(sold);

    database.deleteCar(UUID.fromString(sold));

    assertThat(database.events(sold)).isEmpty();
    assertThat(database.events(used)).containsExactly("CarAdded");
  }

  @Test
  void aDeletionThatIsTakenBackLeavesTheEvents() {
    final String car = addedCar("anna", "click-0001");

    QuarkusTransaction.begin();
    database.deleteCar(UUID.fromString(car));
    assertThat(database.events(car)).isEmpty();
    QuarkusTransaction.rollback();

    assertThat(database.count("t_car")).isEqualTo(1);
    assertThat(database.events(car)).containsExactly("CarAdded");
  }

  private void remind(final String car) {
    QuarkusTransaction.requiringNew().run(() -> outbox.append("ReminderDue", car, Map.of()));
  }
}
