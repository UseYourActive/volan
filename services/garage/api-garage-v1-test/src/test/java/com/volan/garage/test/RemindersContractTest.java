package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.Problem;
import com.volan.garage.generated.contract.garage.v1.model.ReminderList;
import io.restassured.response.Response;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

/** Nobody outside can start a run, so what a reminder looks like is in ReminderResourceTest. */
@Tag("contract")
class RemindersContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final UUID nowhere = UUID.randomUUID();

  @Test
  void withoutRemindersTheListIsEmpty() {
    Cars.added(anna);

    assertThat(CarReminders.get(anna)).isEqualTo(new ReminderList().reminders(List.of()));
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final String seen = CarReminders.pathOfSeen(nowhere);
    assertProblem(CarReminders.markSeen(anna, nowhere), 404, "REMINDER_NOT_FOUND");
    assertProblem(Cars.nobody().get(CarReminders.PATH), 401, "NOT_SIGNED_IN");
    assertProblem(Cars.nobody().put(seen), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(CarReminders.PATH), 403, "NOT_ALLOWED");
    assertProblem(Client.signedIn(anna, "customer").put(seen), 403, "NOT_ALLOWED");
  }

  private static void assertProblem(final Response answer, final int status, final String code) {
    final Problem problem =
        answer
            .then()
            .statusCode(status)
            .contentType("application/problem+json")
            .extract()
            .as(Problem.class);
    assertThat(problem.getCode()).isEqualTo(code);
    assertThat(problem.getStatus()).isEqualTo(status);
  }
}
