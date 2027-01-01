package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.ReminderSteps.listReminders;
import static com.volan.garage.testing.ReminderSteps.markSeen;
import static com.volan.garage.testing.ReminderSteps.remind;
import static com.volan.garage.testing.ReminderSteps.reminderTimes;
import static com.volan.garage.testing.ReminderSteps.sendTimes;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.is;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.reminder.control.ReminderRunBA;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.ReminderSteps;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ReminderTimesResourceTest {

  private static final LocalDate END = LocalDate.of(2027, 3, 31);

  @Inject Database database;
  @Inject ReminderRunBA reminders;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClock(100);
  }

  private static void stopTheClock(final int daysLeft) {
    QuarkusMock.installMockForType(
        Clock.fixed(
            END.minusDays(daysLeft).atTime(12, 0).toInstant(ZoneOffset.UTC), ZoneOffset.UTC),
        Clock.class);
  }

  private void runWith(final int daysLeft) {
    stopTheClock(daysLeft);
    reminders.run();
  }

  private static String carWithAPaper(final String owner, final String kind, final String from) {
    final String car = addedCar(owner, UUID.randomUUID().toString());
    return addPaper(
            member(owner), car, UUID.randomUUID().toString(), paper(kind, from, END.toString()))
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private static void assertTimes(final String owner, final Integer... daysBefore) {
    final Map<String, Object> answer =
        reminderTimes(member(owner)).statusCode(200).extract().path("$");
    assertThat(answer)
        .isEqualTo(Map.of("offered", List.of(30, 14, 7, 1), "daysBefore", List.of(daysBefore)));
  }

  @Test
  void aNewPersonHasEveryTimeAndAChoiceHoldsForAllTheirPapersAndNobodyElse() {
    final String inspection = carWithAPaper("anna", "INSPECTION", "2025-04-01");
    final String vignette = carWithAPaper("anna", "VIGNETTE", "2026-04-01");
    final String ofBoris = carWithAPaper("boris", "INSPECTION", "2025-04-01");
    assertTimes("anna", 30, 14, 7, 1);

    sendTimes(member("anna"), "{\"daysBefore\":[1]}")
        .statusCode(200)
        .body("offered", contains(30, 14, 7, 1))
        .body("daysBefore", contains(1));

    assertTimes("anna", 1);
    assertTimes("boris", 30, 14, 7, 1);
    for (int daysLeft = 31; daysLeft >= 0; daysLeft--) {
      runWith(daysLeft);
    }
    assertThat(database.steps(inspection)).containsExactly(1);
    assertThat(database.steps(vignette)).containsExactly(1);
    assertThat(database.steps(ofBoris)).containsExactly(30, 14, 7, 1);
  }

  @Test
  void theOrderOfTheRequestDoesNotMatterAndTheAnswerHasTheLargestFirst() {
    sendTimes(member("anna"), "{\"daysBefore\":[1,30,7]}")
        .statusCode(200)
        .body("daysBefore", contains(30, 7, 1));
    assertTimes("anna", 30, 7, 1);
  }

  @Test
  void everyTimeCanBeOffAndThatIsNotTheSameAsNeverHavingChosen() {
    sendTimes(member("anna"), "{\"daysBefore\":[]}").statusCode(200).body("daysBefore", empty());
    assertTimes("anna");

    remind("anna", 14);
    assertTimes("anna", 14);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "{\"daysBefore\":[5]}",
        "{\"daysBefore\":[0]}",
        "{\"daysBefore\":[-1]}",
        "{\"daysBefore\":[30,5]}",
        "{\"daysBefore\":[7,7]}",
        "{\"daysBefore\":[null]}",
        "{\"daysBefore\":[7,null]}",
        "{\"daysBefore\":null}",
        "{\"daysBefore\":[\"soon\"]}",
        "{\"daysBefore\":7}",
        "{}"
      })
  void whatIsNotOfferedOrThereTwiceIsRefusedAndTheChoiceStays(final String body) {
    remind("anna", 30, 7);
    final List<Map<String, Object>> before = database.chosenTimes();

    sendTimes(member("anna"), body)
        .statusCode(400)
        .contentType("application/problem+json")
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains("daysBefore"));

    assertThat(database.chosenTimes()).hasSize(2).isEqualTo(before);
    assertTimes("anna", 30, 7);
  }

  @Test
  void aRefusedFirstChoiceIsNone() {
    sendTimes(member("anna"), "{\"daysBefore\":[5]}").statusCode(400);

    assertThat(database.count("t_reminder_choice")).isZero();
  }

  @Test
  void aRepeatChangesNothingAndATimeThatStaysOnKeepsItsMoment() {
    remind("anna", 30, 14);
    remind("anna", 30, 14, 7);
    final List<Map<String, Object>> before = database.chosenTimes();
    // Only the one that was switched off by the first choice was not on from the beginning
    assertThat(before.get(0).get("on_since")).isNull();
    assertThat(before.get(1).get("on_since")).isNotNull();
    assertThat(before.get(2).get("on_since")).isNotNull();

    stopTheClock(50);
    remind("anna", 30, 14, 7);
    assertThat(database.chosenTimes()).isEqualTo(before);

    remind("anna", 30, 14);
    assertThat(database.chosenTimes()).isEqualTo(before.subList(0, 2));
  }

  @Test
  void anOpenReminderStaysAfterItsTimeWasSwitchedOffUntilItIsSeen() {
    final String paper = carWithAPaper("anna", "INSPECTION", "2025-04-01");
    runWith(7);

    remind("anna", 30);
    reminders.run();

    final String reminder =
        listReminders(member("anna"))
            .statusCode(200)
            .body("reminders.paperId", contains(paper))
            .extract()
            .path("reminders[0].reminderId");
    markSeen(member("anna"), reminder).statusCode(204);
    listReminders(member("anna")).body("reminders", empty());
  }

  /** Also the very first two, when there is no row to lock yet. */
  @Test
  void ofTwoChoicesAtTheSameMomentOneWinsWhole() {
    for (int round = 0; round < 20; round++) {
      final String owner = "owner-" + round;
      for (int again = 0; again < 2; again++) {
        final CompletableFuture<Void> one =
            CompletableFuture.runAsync(() -> remind(owner, 30, 7));
        final CompletableFuture<Void> other =
            CompletableFuture.runAsync(() -> remind(owner, 14, 1));
        CompletableFuture.allOf(one, other).join();

        final List<Integer> now =
            reminderTimes(member(owner)).statusCode(200).extract().path("daysBefore");
        assertThat(now).isIn(List.of(30, 7), List.of(14, 1));
      }
    }
  }

  @Test
  void itIsClosedWithoutAToken() {
    reminderTimes(given()).statusCode(401);
    sendTimes(given(), "{\"daysBefore\":[1]}").statusCode(401);

    assertThat(database.count("t_reminder_choice")).isZero();
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasTimes(final String role) {
    final String token = TestIdentity.token("anna", role);

    reminderTimes(given().auth().oauth2(token)).statusCode(403);
    sendTimes(given().auth().oauth2(token), "{\"daysBefore\":[1]}").statusCode(403);

    assertThat(database.count("t_reminder_choice")).isZero();
  }

  /** No request names a person, and a name that is sent all the same changes nothing. */
  @Test
  void nobodyReadsOrChangesTheChoiceOfAnotherPerson() {
    remind("anna", 30);

    sendTimes(member("boris").queryParam("ownerId", "anna"), "{\"daysBefore\":[7]}")
        .statusCode(200);
    member("boris")
        .queryParam("ownerId", "anna")
        .get(ReminderSteps.TIMES)
        .then()
        .body("daysBefore", contains(7));

    assertTimes("anna", 30);
  }
}
