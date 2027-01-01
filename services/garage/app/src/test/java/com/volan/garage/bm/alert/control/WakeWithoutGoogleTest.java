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
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Clock;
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

  @Test
  void aReminderIsMadeAndNothingWaitsToBeSent() {
    database.clean();
    QuarkusMock.installMockForType(
        Clock.fixed(Instant.parse("2027-03-24T12:00:00Z"), ZoneOffset.UTC), Clock.class);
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
}
