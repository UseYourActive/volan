package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.changePaper;
import static com.volan.garage.testing.PaperSteps.deletePaper;
import static com.volan.garage.testing.PaperSteps.insuranceInParts;
import static com.volan.garage.testing.PaperSteps.markPart;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.part;
import static com.volan.garage.testing.ReminderSteps.listReminders;
import static com.volan.garage.testing.ReminderSteps.markSeen;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.is;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.reminder.control.ReminderRunBA;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ReminderResourceTest {

  @Inject Database database;
  @Inject ReminderRunBA reminders;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockOn("2027-03-24");
    car = addedCar("anna", "click-0001");
  }

  private static void stopTheClockOn(final String day) {
    QuarkusMock.installMockForType(
        Clock.fixed(Instant.parse(day + "T10:00:00Z"), ZoneOffset.UTC), Clock.class);
  }

  private void runOn(final String day) {
    stopTheClockOn(day);
    reminders.run();
  }

  private static String newPaper(
      final String owner, final String car, final Map<String, Object> paper) {
    return addPaper(member(owner), car, UUID.randomUUID().toString(), paper)
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private String inspection(final String until) {
    return newPaper("anna", car, paper("INSPECTION", "2025-04-01", until));
  }

  private static ValidatableResponse open(final String owner) {
    return listReminders(member(owner)).statusCode(200);
  }

  private static String firstOpen(final String owner) {
    return open(owner).extract().path("reminders[0].reminderId");
  }

  @Test
  void theListHasTheSoonestDeadlineFirstWithTheDaysLeftToday() {
    final String vignette = newPaper("anna", car, paper("VIGNETTE", "2026-04-10", "2027-04-09"));
    final String inspection = inspection("2027-03-31");
    runOn("2027-03-24");
    stopTheClockOn("2027-03-26");

    open("anna")
        .body("reminders.paperId", contains(inspection, vignette))
        .body("reminders.daysLeft", contains(5, 14));
    final Map<String, Object> first = open("anna").extract().path("reminders[0]");
    assertThat(first)
        .isEqualTo(
            Map.of(
                "reminderId", firstOpen("anna"),
                "carId", car,
                "carName", "Family car",
                "paperId", inspection,
                "kind", "INSPECTION",
                "validUntil", "2027-03-31",
                "dueOn", "2027-03-31",
                "reason", "END",
                "daysLeft", 5));
  }

  @Test
  void aSeenReminderIsNotThereAndTheNextStepIs() {
    final String inspection = inspection("2027-03-31");
    runOn("2027-03-01");
    final String first = firstOpen("anna");

    markSeen(member("anna"), first).statusCode(204);
    open("anna").body("reminders", empty());
    final List<Map<String, Object>> seen = database.reminders();
    assertThat(seen.getFirst().get("seen_at")).isNotNull();

    stopTheClockOn("2027-03-02");
    markSeen(member("anna"), first).statusCode(204);
    assertThat(database.reminders()).isEqualTo(seen);

    runOn("2027-03-24");
    open("anna").body("reminders.paperId", contains(inspection));
  }

  @Test
  void ofTwoUnseenStepsOnlyTheLastIsThereAndTheOlderDoesNotComeBack() {
    final String inspection = inspection("2027-03-31");
    runOn("2027-03-01");
    final String older = firstOpen("anna");
    runOn("2027-03-24");

    assertThat(database.steps(inspection)).containsExactly(30, 7);
    open("anna").body("reminders.paperId", contains(inspection));
    final String last = firstOpen("anna");
    assertThat(last).isNotEqualTo(older);

    markSeen(member("anna"), last).statusCode(204);
    open("anna").body("reminders", empty());
  }

  @Test
  void afterRenewingThePaperTheOldReminderIsGoneAndTheNewEndStartsAnew() {
    final String old = inspection("2027-03-31");
    runOn("2027-03-24");
    open("anna").body("reminders.paperId", contains(old));

    final String renewed = inspection("2028-03-31");
    open("anna").body("reminders", empty());
    runOn("2027-03-30");
    open("anna").body("reminders", empty());

    runOn("2028-03-01");
    open("anna")
        .body("reminders.paperId", contains(renewed))
        .body("reminders.daysLeft", is(List.of(30)));
    assertThat(database.steps(old)).containsExactly(7);
    assertThat(database.steps(renewed)).containsExactly(30);
  }

  @Test
  void aChangedEndStartsAnewAndADeletedPaperTakesItsRemindersAlong() {
    final String inspection = inspection("2027-03-31");
    runOn("2027-03-24");

    changePaper(member("anna"), car, inspection, paper("INSPECTION", "2025-04-01", "2027-04-30"))
        .statusCode(200);
    open("anna").body("reminders", empty());
    runOn("2027-04-01");
    open("anna").body("reminders.dueOn", contains("2027-04-30"));

    deletePaper(member("anna"), car, inspection).statusCode(204);
    open("anna").body("reminders", empty());
    assertThat(database.reminders()).isEmpty();
  }

  @Test
  void aPaidPartIsNotInTheListAndNotRemindedAgain() {
    final String insurance = newPaper("anna", car, insuranceInParts(part("2026-09-19", false)));
    // 7 days before the part and 193 before the end
    runOn("2026-09-12");
    open("anna")
        .body("reminders.reason", contains("PAYMENT"))
        .body("reminders.dueOn", contains("2026-09-19"))
        .body("reminders.daysLeft", contains(7));

    markPart(member("anna"), car, insurance, "2026-09-19", true).statusCode(200);

    open("anna").body("reminders", empty());
    runOn("2026-09-18");
    runOn("2026-09-20");
    open("anna").body("reminders", empty());
    assertThat(database.reminders()).hasSize(1);
  }

  @Test
  void theRemindersOfAnArchivedCarAreGoneUntilItIsBroughtBackAndCanBeSeenMeanwhile() {
    inspection("2027-03-31");
    newPaper("anna", car, paper("VIGNETTE", "2026-04-01", "2027-03-30"));
    runOn("2027-03-24");
    final String vignette = firstOpen("anna");

    archive(member("anna"), car).statusCode(200);
    open("anna").body("reminders", empty());
    markSeen(member("anna"), vignette).statusCode(204);

    restore(member("anna"), car).statusCode(204);
    open("anna").body("reminders.kind", contains("INSPECTION"));
  }

  @Test
  void aStrangerSeesOnlyTheirOwnAndCannotTellAReminderFromNone() {
    final String hers = inspection("2027-03-31");
    final String carOfBoris = addedCar("boris", "click-0002");
    final String his =
        newPaper("boris", carOfBoris, paper("INSPECTION", "2025-04-01", "2027-03-31"));
    runOn("2027-03-24");

    open("anna").body("reminders.paperId", contains(hers));
    open("boris").body("reminders.paperId", contains(his));
    open("clara").body("reminders", empty());

    final List<Map<String, Object>> before = database.reminders();
    for (final Object foreign : List.of(firstOpen("anna"), UUID.randomUUID())) {
      markSeen(member("boris"), foreign)
          .statusCode(404)
          .body("code", is("REMINDER_NOT_FOUND"))
          .body("detail", is("There is no reminder " + foreign));
    }
    assertThat(database.reminders()).hasSize(2).isEqualTo(before);
  }

  @Test
  void whatIsNoIdIsNotFound() {
    markSeen(member("anna"), "not-an-id").statusCode(404);
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    inspection("2027-03-31");
    runOn("2027-03-24");
    final List<Map<String, Object>> before = database.reminders();

    listReminders(given()).statusCode(401);
    markSeen(given(), firstOpen("anna")).statusCode(401);

    assertThat(database.reminders()).isEqualTo(before);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasReminders(final String role) {
    inspection("2027-03-31");
    runOn("2027-03-24");
    final List<Map<String, Object>> before = database.reminders();
    final String token = TestIdentity.token("anna", role);

    listReminders(given().auth().oauth2(token)).statusCode(403);
    markSeen(given().auth().oauth2(token), firstOpen("anna")).statusCode(403);

    assertThat(database.reminders()).isEqualTo(before);
  }
}
