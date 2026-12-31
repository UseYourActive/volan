package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.ProposalSteps.askProposal;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CarSteps;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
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
import org.junit.jupiter.params.provider.CsvSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class PaperProposalResourceTest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_30_APRIL = Instant.parse("2027-04-30T20:59:59Z");

  private static final String WEEK = "?kind=VIGNETTE&from=2027-03-10&sort=WEEK";

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockAt(LATE_ON_30_APRIL);
    car = addedCar("anna", "click-0001");
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  /** Compared whole, so what a kind does not have is absent and not null. */
  private void isProposed(final String query, final Map<String, Object> expected) {
    final Map<String, Object> answer =
        askProposal(member("anna"), car, query).statusCode(200).extract().path("$");
    assertThat(answer).isEqualTo(expected);
  }

  @Test
  void aVignetteHasItsDaysAndItsPrice() {
    isProposed(
        WEEK, Map.of("validFrom", "2027-03-10", "validUntil", "2027-03-16", "priceCents", 1_000));
    isProposed(
        "?kind=VIGNETTE&from=2027-03-10&sort=WEEKEND",
        Map.of("validFrom", "2027-03-12", "validUntil", "2027-03-14", "priceCents", 660));
    isProposed(
        "?kind=VIGNETTE&from=2027-03-10&sort=DAY&startsAt=14:00",
        Map.of("validFrom", "2027-03-10", "validUntil", "2027-03-11", "priceCents", 530));
  }

  @Test
  void aVignetteWithoutAKnownPriceHasNone() {
    isProposed(
        "?kind=VIGNETTE&from=2026-02-02&sort=DAY",
        Map.of("validFrom", "2026-02-02", "validUntil", "2026-02-02"));
  }

  @Test
  void anInsuranceHasTheDaysOfItsParts() {
    isProposed(
        "?kind=INSURANCE&from=2027-01-31&parts=4",
        Map.of(
            "validFrom",
            "2027-01-31",
            "validUntil",
            "2028-01-30",
            "payments",
            List.of("2027-01-31", "2027-04-30", "2027-07-31", "2027-10-31")));
    isProposed(
        "?kind=INSURANCE&from=2027-01-31",
        Map.of(
            "validFrom",
            "2027-01-31",
            "validUntil",
            "2028-01-30",
            "payments",
            List.of("2027-01-31")));
  }

  @ParameterizedTest
  @CsvSource({
    "2024, 2027-11-10, PASSED, 2029-11-09",
    "2023, 2027-11-10, PASSED, 2028-11-09",
    ", 2027-11-10, PASSED, 2028-11-09",
    "2024, 2027-11-10, FAILED, 2027-11-10",
    "2026, 2026-05-20, NOT_YET_INSPECTED, 2029-05-19"
  })
  void anInspectionLooksAtTheYearOfTheCar(
      final Integer year, final String from, final String result, final String until) {
    car = addedCarOf(year);

    isProposed(
        "?kind=INSPECTION&from=" + from + "&result=" + result,
        Map.of("validFrom", from, "validUntil", until));
  }

  private static String addedCarOf(final Integer year) {
    final Map<String, Object> details =
        year == null ? Map.of("name", "Family car") : Map.of("name", "Family car", "year", year);
    return CarSteps.add(member("anna"), "click-0002", details)
        .statusCode(201)
        .extract()
        .path("carId");
  }

  @Test
  void theDiscountOfTheTaxEndsWithThe30thOfAprilInBulgaria() {
    final String tax = "?kind=TAX&from=2027-03-10";
    isProposed(
        tax,
        Map.of(
            "validFrom",
            "2027-01-01",
            "validUntil",
            "2027-10-31",
            "payments",
            List.of("2027-04-30"),
            "discountUntil",
            "2027-04-30",
            "discountPercent",
            5));

    stopTheClockAt(LATE_ON_30_APRIL.plusSeconds(1));

    isProposed(
        tax,
        Map.of(
            "validFrom",
            "2027-01-01",
            "validUntil",
            "2027-10-31",
            "payments",
            List.of("2027-06-30")));
    isProposed(
        tax + "&parts=2",
        Map.of(
            "validFrom",
            "2027-01-01",
            "validUntil",
            "2027-10-31",
            "payments",
            List.of("2027-06-30", "2027-10-31")));
  }

  @ParameterizedTest
  @CsvSource({
    "?from=2027-03-10, kind",
    "?kind=BICYCLE&from=2027-03-10, kind",
    "?kind=TAX, from",
    "?kind=TAX&from=2027-02-30, from",
    "?kind=TAX&from=tomorrow, from",
    "?kind=TAX&from=1899-12-31, from",
    "?kind=VIGNETTE&from=2027-03-10, sort",
    "?kind=VIGNETTE&from=2027-03-10&sort=CENTURY, sort",
    "?kind=VIGNETTE&from=2027-03-10&sort=DAY&startsAt=24:00, startsAt",
    "?kind=VIGNETTE&from=2027-03-10&sort=WEEK&startsAt=14:00, startsAt",
    "?kind=INSPECTION&from=2027-03-10, result",
    "?kind=INSPECTION&from=2027-03-10&result=MAYBE, result",
    "?kind=INSURANCE&from=2027-03-10&parts=3, parts",
    "?kind=TAX&from=2027-03-10&parts=4, parts",
    "?kind=TAX&from=2027-03-10&sort=WEEK, sort",
    "?kind=VIGNETTE&from=2027-03-10&sort=WEEK&parts=2, parts",
    "?kind=INSURANCE&from=2027-03-10&result=PASSED, result"
  })
  void whatDoesNotFitIsRefusedByName(final String query, final String field) {
    askProposal(member("anna"), car, query)
        .statusCode(400)
        .contentType("application/problem+json")
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains(field));
  }

  @Test
  void aStrangerCannotTellTheCarFromOneThatDoesNotExist() {
    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      askProposal(member("boris"), unknown, WEEK)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"))
          .body("$", not(hasKey("validUntil")));
    }
  }

  @Test
  void askingStoresNothingAndWorksForAnArchivedCar() {
    archive(member("anna"), car).statusCode(200);
    final var before = List.of(database.cars(), database.papers());

    askProposal(member("anna"), car, WEEK).statusCode(200);

    assertThat(List.of(database.cars(), database.papers())).isEqualTo(before);
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    askProposal(given(), car, WEEK).statusCode(401);
  }

  @Test
  void onlyAMemberCanAsk() {
    askProposal(given().auth().oauth2(TestIdentity.token("anna", "customer")), car, WEEK)
        .statusCode(403);
  }
}
