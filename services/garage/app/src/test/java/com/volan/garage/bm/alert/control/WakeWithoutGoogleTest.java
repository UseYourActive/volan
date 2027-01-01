package com.volan.garage.bm.alert.control;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PhoneSteps.register;
import static org.assertj.core.api.Assertions.assertThat;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.reminder.control.ReminderRunBA;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** An environment without the settings of Google, as all are until #83. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class WakeWithoutGoogleTest {

  @Inject Database database;
  @Inject ReminderRunBA reminders;
  @Inject WakeSendingBA sending;
  @Inject WakeChangesBA changes;

  @Test
  void aReminderIsMadeAndNothingWaitsToBeSent() {
    database.clean();
    stopTheClockAt(Instant.parse("2027-03-24T12:00:00Z"));
    register(member("anna"), UUID.randomUUID(), "made-up-address").statusCode(204);
    addPaper(
            member("anna"),
            addedCar("anna", "click-0001"),
            "click-0002",
            paper("INSPECTION", "2026-04-01", "2027-03-31"))
        .statusCode(201);

    try (LogLines log = new LogLines()) {
      reminders.run();
      sending.sendWaiting();
      sending.measure();
      assertThat(log.text()).doesNotContain("Google");
    }

    assertThat(database.reminders()).hasSize(1);
    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void whatWaitedWhenTheSettingsWereTakenAwayIsGoneAfterADay() {
    database.clean();
    final Instant noted = Instant.parse("2027-03-24T12:00:00Z");
    stopTheClockAt(noted);
    register(member("anna"), UUID.randomUUID(), "made-up-address").statusCode(204);
    QuarkusTransaction.requiringNew().run(() -> changes.noteFor("anna"));

    stopTheClockAt(noted.plus(Duration.ofHours(24)));
    sending.sendWaiting();
    assertThat(database.count("t_wake")).isEqualTo(1);
    stopTheClockAt(noted.plus(Duration.ofHours(24)).plusSeconds(1));
    sending.sendWaiting();

    assertThat(database.count("t_wake")).isZero();
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }
}
