package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.add;
import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.DeadlineSteps.askDeadlines;
import static com.volan.garage.testing.FillSteps.but;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.deletePaper;
import static com.volan.garage.testing.PaperSteps.insuranceInParts;
import static com.volan.garage.testing.PaperSteps.markPart;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.part;
import static com.volan.garage.testing.PaperSteps.taxInParts;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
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
class DeadlineResourceTest {

  private static final List<String> KINDS = List.of("INSURANCE", "INSPECTION", "VIGNETTE", "TAX");

  @Inject Database database;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockAt("2026-12-31T10:00:00Z");
  }

  private static void stopTheClockAt(final String moment) {
    QuarkusMock.installMockForType(Clock.fixed(Instant.parse(moment), ZoneOffset.UTC), Clock.class);
  }

  private static String newCar(final String owner, final String name) {
    return add(member(owner), UUID.randomUUID().toString(), name, null)
        .statusCode(201)
        .extract()
        .path("carId");
  }

  private static String newPaper(
      final String owner, final String car, final String kind, final String until) {
    return addPaper(
            member(owner), car, UUID.randomUUID().toString(), paper(kind, "2020-01-01", until))
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private static ValidatableResponse deadlines(final String owner) {
    return askDeadlines(member(owner)).statusCode(200);
  }

  @Test
  void thePapersOfBothCarsAreThereTheOneThatEndsSoonestFirst() {
    final String family = newCar("anna", "Family car");
    final String van = newCar("anna", "Old van");
    final String tax = newPaper("anna", family, "TAX", "2027-06-30");
    final String vignette = newPaper("anna", van, "VIGNETTE", "2027-01-08");
    final String insurance = newPaper("anna", family, "INSURANCE", "2026-12-19");
    final String inspection = newPaper("anna", van, "INSPECTION", "2027-03-31");

    final Map<String, Object> answer = deadlines("anna").extract().path("$");

    assertThat(answer)
        .isEqualTo(
            Map.of(
                "papers",
                List.of(
                    deadline(family, "Family car", insurance, "INSURANCE", "2026-12-19", -12),
                    deadline(van, "Old van", vignette, "VIGNETTE", "2027-01-08", 8),
                    deadline(van, "Old van", inspection, "INSPECTION", "2027-03-31", 90),
                    deadline(family, "Family car", tax, "TAX", "2027-06-30", 181)),
                "cars",
                List.of(
                    Map.of("carId", van, "name", "Old van", "missing", List.of("INSURANCE", "TAX")),
                    Map.of(
                        "carId",
                        family,
                        "name",
                        "Family car",
                        "missing",
                        List.of("INSPECTION", "VIGNETTE")))));
  }

  private static Map<String, Object> deadline(
      final String carId,
      final String carName,
      final String paperId,
      final String kind,
      final String validUntil,
      final int daysLeft) {
    return Map.of(
        "carId", carId,
        "carName", carName,
        "paperId", paperId,
        "kind", kind,
        "validUntil", validUntil,
        "dueOn", validUntil,
        "reason", "END",
        "daysLeft", daysLeft);
  }

  @Test
  void nobodySeesTheDeadlinesOfAnother() {
    final String ofAnna = addedCar("anna", "click-0001");
    final String ofBoris = addedCar("boris", "click-0002");
    newPaper("anna", ofAnna, "TAX", "2027-06-30");
    final String paperOfBoris = newPaper("boris", ofBoris, "TAX", "2027-06-30");

    deadlines("boris")
        .body("papers.paperId", contains(paperOfBoris))
        .body("cars.carId", contains(ofBoris));
    deadlines("clara").body("papers", empty()).body("cars", empty());
  }

  @Test
  void anArchivedCarIsNotThereUntilItIsBroughtBack() {
    final String sold = newCar("anna", "Sold");
    final String used = newCar("anna", "Used");
    final String paperOfSold = newPaper("anna", sold, "TAX", "2027-01-01");
    final String paperOfUsed = newPaper("anna", used, "TAX", "2027-06-30");
    archive(member("anna"), sold).statusCode(200);

    deadlines("anna")
        .body("papers.paperId", contains(paperOfUsed))
        .body("cars.carId", contains(used));

    restore(member("anna"), sold);
    deadlines("anna")
        .body("papers.paperId", contains(paperOfSold, paperOfUsed))
        .body("cars.carId", contains(used, sold));
  }

  @Test
  void aPaperThatIsHistoryIsNotThereUntilItCountsAgain() {
    final String car = newCar("anna", "Family car");
    final String other = newCar("anna", "Old van");
    final String before = newPaper("anna", car, "INSURANCE", "2027-03-31");
    final String last = newPaper("anna", car, "INSURANCE", "2028-03-31");
    newPaper("anna", car, "INSURANCE", "2026-03-31");
    // On the same day the one added last counts
    newPaper("anna", car, "TAX", "2028-06-30");
    final String tax = newPaper("anna", car, "TAX", "2028-06-30");
    // Another car has its own insurance that counts
    final String ofOther = newPaper("anna", other, "INSURANCE", "2026-01-01");

    deadlines("anna").body("papers.paperId", contains(ofOther, last, tax));

    deletePaper(member("anna"), car, last).statusCode(204);
    deadlines("anna").body("papers.paperId", contains(ofOther, before, tax));
  }

  @Test
  void theDayIsTheOneInBulgaria() {
    final String car = newCar("anna", "Family car");
    newPaper("anna", car, "INSURANCE", "2027-04-01");

    stopTheClockAt("2027-03-31T20:59:59Z");
    deadlines("anna").body("papers.daysLeft", contains(1));
    stopTheClockAt("2027-03-31T22:30:00Z");
    deadlines("anna").body("papers.daysLeft", contains(0));
    stopTheClockAt("2027-04-01T21:00:00Z");
    deadlines("anna").body("papers.daysLeft", contains(-1));
  }

  @Test
  void aCarWithoutAnInspectionIsNamedWithTheMissingKind() {
    final String car = newCar("anna", "Family car");
    for (final String kind : List.of("INSURANCE", "VIGNETTE", "TAX")) {
      newPaper("anna", car, kind, "2027-06-30");
    }

    deadlines("anna")
        .body("cars", hasSize(1))
        .body("cars[0].carId", is(car))
        .body("cars[0].name", is("Family car"))
        .body("cars[0].missing", contains("INSPECTION"));

    newPaper("anna", car, "INSPECTION", "2026-01-01");
    deadlines("anna").body("cars[0].missing", empty());
  }

  private static String added(final String car, final Map<String, Object> paper) {
    return addPaper(member("anna"), car, UUID.randomUUID().toString(), paper)
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  @Test
  void anInsuranceWithAnOpenPartIsThereTwiceTheSoonestFirst() {
    final String car = newCar("anna", "Family car");
    final String insurance =
        added(car, insuranceInParts(part("2026-04-01", true), part("2027-01-10", false)));
    final String vignette = newPaper("anna", car, "VIGNETTE", "2027-02-01");

    deadlines("anna")
        .body("papers.paperId", contains(insurance, vignette, insurance))
        .body("papers.reason", contains("PAYMENT", "END", "END"))
        .body("papers.dueOn", contains("2027-01-10", "2027-02-01", "2027-03-31"))
        .body("papers.daysLeft", contains(10, 32, 90))
        .body("papers.validUntil", contains("2027-03-31", "2027-02-01", "2027-03-31"));

    markPart(member("anna"), car, insurance, "2027-01-10", true).statusCode(200);
    deadlines("anna").body("papers.reason", contains("END", "END"));
  }

  @Test
  void aTaxIsGoneWhenAllItsPartsArePaidAndIsNotMissing() {
    final String car = newCar("anna", "Family car");
    final String tax =
        added(car, taxInParts(2027, part("2027-06-30", false), part("2027-10-31", false)));
    deadlines("anna")
        .body("papers.dueOn", contains("2027-06-30", "2027-10-31"))
        .body("papers.reason", contains("PAYMENT", "PAYMENT"));

    markPart(member("anna"), car, tax, "2027-06-30", true).statusCode(200);
    deadlines("anna").body("papers.dueOn", contains("2027-10-31"));
    markPart(member("anna"), car, tax, "2027-10-31", true).statusCode(200);

    deadlines("anna")
        .body("papers", empty())
        .body("cars[0].missing", contains("INSURANCE", "INSPECTION", "VIGNETTE"));
  }

  @Test
  void anOpenPartOfLastYearsTaxStaysAfterTheNewTax() {
    final String car = newCar("anna", "Family car");
    final String old =
        added(car, taxInParts(2026, part("2026-06-30", true), part("2026-10-31", false)));
    final String paid = added(car, taxInParts(2025, part("2025-06-30", true)));
    final String now = added(car, taxInParts(2027, part("2027-06-30", false)));

    deadlines("anna")
        .body("papers.paperId", contains(old, now))
        .body("papers.paperId", not(hasItem(paid)))
        .body("papers.dueOn", contains("2026-10-31", "2027-06-30"))
        .body("papers.daysLeft", contains(-61, 181));
  }

  @Test
  void twentyCarsWithEightyPapersNeedAtMostThreeQueries() {
    final LocalDate first = LocalDate.of(2027, 1, 1);
    for (int i = 0; i < 20; i++) {
      final String car = newCar("anna", "Car " + i);
      for (final String kind : KINDS) {
        final String until = first.plusDays(i).toString();
        final Map<String, Object> paper = paper(kind, "2020-01-01", until);
        added(
            car,
            kind.equals("INSURANCE")
                ? but(paper, "insurance", Map.of("payments", List.of(part(until, false))))
                : paper);
      }
    }

    final Database.Work work =
        database.watch(
            () -> deadlines("anna").body("papers", hasSize(100)).body("cars", hasSize(20)));

    assertThat(work.queries()).isBetween(1, 3);
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    askDeadlines(given()).statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberCanAskWhatEndsNext(final String role) {
    askDeadlines(given().auth().oauth2(TestIdentity.token("anna", role))).statusCode(403);
  }
}
