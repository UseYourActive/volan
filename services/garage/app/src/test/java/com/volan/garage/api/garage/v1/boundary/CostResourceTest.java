package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CostSteps.askCosts;
import static com.volan.garage.testing.ExpenseSteps.addExpense;
import static com.volan.garage.testing.ExpenseSteps.expense;
import static com.volan.garage.testing.FillSteps.but;
import static com.volan.garage.testing.FillSteps.full;
import static com.volan.garage.testing.FillSteps.note;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.insuranceInParts;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.part;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.expense.entity.ExpenseKind;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class CostResourceTest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_NEW_YEARS_EVE = Instant.parse("2026-12-31T21:59:59Z");

  private static final String YEAR = "?from=2026-01-01&to=2026-12-31";

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockAt(LATE_ON_NEW_YEARS_EVE);
    car = addedCar("anna", "click-0001");
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  private static String newKey() {
    return UUID.randomUUID().toString();
  }

  /**
   * @param cents null when nobody knows the price
   */
  private void addedPaper(final String kind, final String from, final Integer cents) {
    addPaper(
            member("anna"),
            car,
            newKey(),
            but(paper(kind, from, "2027-12-31"), "priceCents", cents))
        .statusCode(201);
  }

  /**
   * @param km null when nobody knows them
   * @param cents null when nobody knows the price
   */
  private void addedInspection(
      final String result, final String day, final Integer km, final Integer cents) {
    // A failed one ends on the day it was done
    final String until = "FAILED".equals(result) ? day : "2027-12-31";
    final Map<String, Object> inspection = but(Map.of("result", result), "odometerKm", km);
    addPaper(
            member("anna"),
            car,
            newKey(),
            but(
                but(paper("INSPECTION", day, until), "priceCents", cents),
                "inspection",
                inspection))
        .statusCode(201);
  }

  private void addedFill(final String day, final int km, final int cents) {
    note(member("anna"), car, newKey(), but(full(day, km, 40_000), "totalCents", cents))
        .statusCode(201);
  }

  /**
   * @param km null when nobody knows them
   */
  private void addedExpense(
      final String kind, final String day, final int cents, final Integer km) {
    addExpense(
            member("anna"),
            car,
            newKey(),
            but(but(expense(kind, day), "totalCents", cents), "odometerKm", km))
        .statusCode(201);
  }

  private ValidatableResponse costs(final String query) {
    return askCosts(member("anna"), car, query).statusCode(200);
  }

  @Test
  void insuranceFuelAndARepairAreAddedUpForTheKilometres() {
    addedPaper("INSURANCE", "2026-04-01", 30_000);
    addedFill("2026-02-10", 50_000, 45_000);
    addedFill("2026-06-10", 58_000, 25_000);
    addedExpense("REPAIR", "2026-06-20", 20_000, 57_000);

    final Map<String, Object> answer = costs(YEAR).extract().path("$");

    assertThat(answer)
        .containsOnlyKeys(
            "from", "to", "totalCents", "byKind", "byMonth", "kilometres", "centsPer100Km")
        .containsEntry("from", "2026-01-01")
        .containsEntry("to", "2026-12-31")
        .containsEntry("totalCents", 120_000)
        .containsEntry("kilometres", 8_000)
        .containsEntry("centsPer100Km", 1_500)
        .containsEntry(
            "byKind",
            List.of(
                Map.of("kind", "FUEL", "totalCents", 70_000),
                Map.of("kind", "INSURANCE", "totalCents", 30_000),
                Map.of("kind", "REPAIR", "totalCents", 20_000)));
    costs(YEAR)
        .body("byMonth", hasSize(12))
        .body("byMonth[0].month", is("2026-01"))
        .body("byMonth[11].month", is("2026-12"))
        .body("byMonth.totalCents", contains(0, 45_000, 0, 30_000, 0, 45_000, 0, 0, 0, 0, 0, 0));
  }

  @Test
  void theFirstAndTheLastDayCountAndNoDayAround() {
    for (final String around : List.of("2026-03-09", "2026-05-21")) {
      addedPaper("TAX", around, 1_000_000);
      addedExpense("WASH", around, 1_000_000, "2026-03-09".equals(around) ? 1 : 900_000);
    }
    addedFill("2026-03-09", 10, 1_000_000);
    addedFill("2026-03-10", 1_000, 1);
    addedFill("2026-05-20", 1_100, 10);
    addedFill("2026-05-21", 800_000, 1_000_000);
    addedPaper("TAX", "2026-03-10", 100);
    addedPaper("TAX", "2026-05-20", 1_000);
    addedExpense("WASH", "2026-03-10", 10_000, 900);
    addedExpense("WASH", "2026-05-20", 100_000, 1_200);

    costs("?from=2026-03-10&to=2026-05-20")
        .body("totalCents", is(111_111))
        .body("byKind.kind", contains("WASH", "TAX", "FUEL"))
        .body("byKind.totalCents", contains(110_000, 1_100, 11))
        .body("byMonth.month", contains("2026-03", "2026-04", "2026-05"))
        .body("byMonth.totalCents", contains(10_101, 0, 101_010))
        .body("kilometres", is(300))
        .body("centsPer100Km", is(37_037));
    costs("?from=2026-03-10&to=2026-03-10").body("totalCents", is(10_101));
  }

  @Test
  void aPaperCountsOnlyOnTheDayItBegins() {
    addedPaper("INSURANCE", "2025-12-31", 30_000);
    addedPaper("VIGNETTE", "2026-01-01", null);
    addedPaper("INSPECTION", "2026-01-01", 0);

    costs(YEAR).body("totalCents", is(0)).body("byKind", empty());
    costs("?from=2025-12-31&to=2026-12-31")
        .body("totalCents", is(30_000))
        .body("byMonth[0].totalCents", is(30_000));
  }

  @Test
  void aPaperPaidInPartsStillCountsInFullOnTheDayItBegins() {
    final Map<String, Object> insurance =
        insuranceInParts(part("2026-04-01", true), part("2027-01-01", false));
    addPaper(member("anna"), car, "click-0001", but(insurance, "priceCents", 30_000))
        .statusCode(201);

    costs("?from=2026-04-01&to=2026-04-01").body("totalCents", is(30_000));
    costs("?from=2026-04-02&to=2027-03-31").body("totalCents", is(0));
  }

  @Test
  void everyKindOfPaperAndExpenseHasItsPlace() {
    final List<String> kinds = new ArrayList<>();
    for (final PaperKind kind : PaperKind.values()) {
      addedPaper(kind.name(), "2026-05-02", 100 - kinds.size());
      kinds.add(kind.name());
    }
    for (final ExpenseKind kind : ExpenseKind.values()) {
      addedExpense(kind.name(), "2026-05-02", 100 - kinds.size(), null);
      kinds.add(kind.name());
    }
    addedFill("2026-05-02", 1_000, 1);
    kinds.add("FUEL");

    assertThat(costs(YEAR).extract().<List<String>>path("byKind.kind")).isEqualTo(kinds);
  }

  @ParameterizedTest
  @ValueSource(longs = {1, 2, 3, 4, 5})
  void kindsAndMonthsAreBothTheTotalForRandomData(final long seed) {
    final Random random = new Random(seed);
    final Map<String, Integer> kinds = new TreeMap<>();
    final Map<String, Integer> months = new TreeMap<>();
    int total = 0;
    int km = 1_000;
    LocalDate day = LocalDate.of(2024, 12, 1);
    // At most 39 days further, so never after the day on which the clock stands
    while (day.isBefore(LocalDate.of(2026, 11, 22))) {
      day = day.plusDays(random.nextInt(40));
      final int cents = random.nextInt(200_000);
      final String kind;
      switch (random.nextInt(3)) {
        case 0 -> {
          kind = PaperKind.values()[random.nextInt(4)].name();
          addedPaper(kind, day.toString(), cents);
        }
        case 1 -> {
          kind = ExpenseKind.values()[random.nextInt(8)].name();
          addedExpense(kind, day.toString(), cents, null);
        }
        default -> {
          kind = "FUEL";
          km += random.nextInt(1_000);
          addedFill(day.toString(), km, cents);
        }
      }
      if (day.getYear() == 2026 && cents > 0) {
        total += cents;
        kinds.merge(kind, cents, Integer::sum);
        months.merge(YearMonth.from(day).toString(), cents, Integer::sum);
      }
    }

    final ValidatableResponse answer = costs(YEAR).body("totalCents", is(total));

    assertThat(sumsOf(answer, "byKind", "kind")).isEqualTo(kinds);
    assertThat(sumsOf(answer, "byMonth", "month")).isEqualTo(months);
    assertThat(kinds.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(total);
    assertThat(months.values().stream().mapToInt(Integer::intValue).sum()).isEqualTo(total);
  }

  /** Those above 0. */
  private static Map<String, Integer> sumsOf(
      final ValidatableResponse answer, final String list, final String name) {
    final Map<String, Integer> sums = new TreeMap<>();
    for (final Map<String, Object> cost : answer.extract().<List<Map<String, Object>>>path(list)) {
      final int cents = (Integer) cost.get("totalCents");
      if (cents > 0) {
        sums.put((String) cost.get(name), cents);
      }
    }
    return sums;
  }

  @Test
  void withFewerThanTwoReadingsNobodyKnowsWhatAKilometreCosts() {
    withoutKilometres(0);
    addedExpense("REPAIR", "2026-05-02", 20_000, null);
    withoutKilometres(20_000);
    addedFill("2026-05-03", 50_000, 7_000);
    withoutKilometres(27_000);
    addedExpense("WASH", "2026-05-04", 1_000, 50_000);
    withoutKilometres(28_000);
    // One more reading outside of the time does not help
    addedFill("2025-05-03", 40_000, 7_000);
    withoutKilometres(28_000);
  }

  @Test
  void theKilometresOfAnInspectionCountWithThoseOfAFill() {
    addedFill("2026-02-10", 10_000, 25_000);
    addedInspection("PASSED", "2026-06-10", 12_000, 5_000);

    costs(YEAR)
        .body("totalCents", is(30_000))
        .body("kilometres", is(2_000))
        .body("centsPer100Km", is(1_500));
  }

  @Test
  void twoInspectionsInOneMonthAreEnoughForTheKilometres() {
    addedInspection("FAILED", "2026-06-10", 12_000, 5_000);
    addedInspection("PASSED", "2026-06-20", 12_050, 5_000);

    costs(YEAR)
        .body("totalCents", is(10_000))
        .body("kilometres", is(50))
        .body("centsPer100Km", is(20_000));
  }

  @Test
  void anInspectionCountsOnTheFirstAndTheLastDayAndOnNoDayAround() {
    addedInspection("PASSED", "2026-03-09", 1, null);
    addedInspection("PASSED", "2026-05-21", 900_000, null);
    addedFill("2026-04-01", 11_000, 30_000);
    costs("?from=2026-03-10&to=2026-05-20").body("$", not(hasKey("kilometres")));

    addedInspection("PASSED", "2026-03-10", 10_000, null);
    costs("?from=2026-03-10&to=2026-05-20").body("kilometres", is(1_000));

    addedInspection("PASSED", "2026-05-20", 12_000, null);
    costs("?from=2026-03-10&to=2026-05-20")
        .body("totalCents", is(30_000))
        .body("kilometres", is(2_000))
        .body("centsPer100Km", is(1_500));
  }

  @Test
  void anInspectionWithoutKilometresOrWithTheSameChangesNothing() {
    addedInspection("PASSED", "2026-05-02", null, 5_000);
    withoutKilometres(5_000);
    addedInspection("PASSED", "2026-05-03", 10_000, null);
    withoutKilometres(5_000);
    addedFill("2026-05-04", 10_000, 20_000);
    withoutKilometres(25_000);
    addedFill("2026-05-05", 12_000, 5_000);
    costs(YEAR).body("kilometres", is(2_000)).body("centsPer100Km", is(1_500));

    addedInspection("PASSED", "2026-05-06", null, null);

    costs(YEAR).body("kilometres", is(2_000)).body("centsPer100Km", is(1_500));
  }

  @Test
  void aFailedInspectionCountsBecauseItsReadingIsAsTrue() {
    addedFill("2026-02-10", 10_000, 30_000);
    addedInspection("FAILED", "2026-06-10", 12_000, null);

    costs(YEAR).body("kilometres", is(2_000)).body("centsPer100Km", is(1_500));
  }

  @Test
  void aCarNotYetInspectedGivesNoKilometresButItsPriceCounts() {
    // Its first day is the one of the registration, not the one on which the kilometres were read
    addedInspection("NOT_YET_INSPECTED", "2026-01-10", 12_000, 5_000);
    addedFill("2026-01-20", 500, 25_000);
    withoutKilometres(30_000);

    // In the same month and of the same kind, so in the same row of the database
    addedInspection("PASSED", "2026-01-30", 2_500, null);

    costs(YEAR)
        .body("totalCents", is(30_000))
        .body("kilometres", is(2_000))
        .body("centsPer100Km", is(1_500));
  }

  @Test
  void theKilometresOfAnInspectionChangeNoSumOfMoney() {
    addedPaper("INSURANCE", "2026-04-01", 30_000);
    addedInspection("PASSED", "2026-04-02", null, 5_000);
    addedFill("2026-04-10", 10_000, 20_000);
    final Map<String, Object> before = costs(YEAR).extract().path("$");

    // Without a price, in a month and of a kind with one, and in a month without any
    addedInspection("PASSED", "2026-04-03", 11_000, null);
    addedInspection("PASSED", "2026-07-03", 12_000, null);
    final Map<String, Object> after = costs(YEAR).extract().path("$");

    assertThat(before).containsEntry("totalCents", 55_000).doesNotContainKey("kilometres");
    assertThat(after)
        .containsEntry("kilometres", 2_000)
        .containsEntry("totalCents", 55_000)
        .containsEntry("byKind", before.get("byKind"))
        .containsEntry("byMonth", before.get("byMonth"));
  }

  /** Absent and not null, as the contract says. */
  private void withoutKilometres(final int total) {
    costs(YEAR)
        .body("totalCents", is(total))
        .body("byMonth", hasSize(12))
        .body("$", not(hasKey("kilometres")))
        .body("$", not(hasKey("centsPer100Km")));
  }

  @Test
  void withoutDaysItIsTheLastTwelveMonthsByTheCalendarInBulgaria() {
    costs("").body("from", is("2026-01-01")).body("to", is("2026-12-31"));

    stopTheClockAt(LATE_ON_NEW_YEARS_EVE.plusSeconds(1));

    costs("")
        .body("from", is("2026-01-02"))
        .body("to", is("2027-01-01"))
        .body("byMonth", hasSize(13));
    costs("?to=2026-06-30").body("from", is("2025-07-01")).body("to", is("2026-06-30"));
    costs("?from=2026-06-30").body("from", is("2026-06-30")).body("to", is("2027-01-01"));
  }

  @Test
  void fiftyYearsAreTheMost() {
    costs("?from=1977-01-01&to=2026-12-31").body("byMonth", hasSize(600));

    isRefused("?from=1976-12-31&to=2026-12-31", "from");
  }

  @Test
  void aTimeThatEndsBeforeItBeginsIsRefused() {
    isRefused("?from=2026-05-02&to=2026-05-01", "from");
    costs("?from=2026-05-02&to=2026-05-02").body("byMonth.month", contains("2026-05"));
  }

  @Test
  void aDayOutsideOfTheCalendarIsRefused() {
    isRefused("?from=1899-12-31&to=1900-01-01", "from");
    isRefused("?to=1899-12-31", "to");
  }

  private void isRefused(final String query, final String field) {
    askCosts(member("anna"), car, query)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains(field));
  }

  @ParameterizedTest
  @ValueSource(strings = {"abc", "2026-02-30", "2026-5-2", "%2B10000-01-01"})
  void whatIsNoDayIsRefused(final String text) {
    askCosts(member("anna").urlEncodingEnabled(false), car, "?from=" + text)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains("from"));
    askCosts(member("anna").urlEncodingEnabled(false), car, "?to=" + text)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains("to"));
  }

  @Test
  void aStrangerCannotAskWhatACarCosts() {
    addedPaper("INSURANCE", "2026-04-01", 30_000);
    addedFill("2026-02-10", 50_000, 45_000);
    addedExpense("REPAIR", "2026-06-20", 20_000, 57_000);
    final var before = everything();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      askCosts(member("boris"), unknown, YEAR)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"))
          .body("$", not(hasKey("totalCents")));
    }
    assertThat(everything()).isEqualTo(before);
  }

  private List<List<Map<String, Object>>> everything() {
    return List.of(database.cars(), database.papers(), database.fills(), database.expenses());
  }

  @Test
  void theCostsOfAnotherCarAreNotCounted() {
    addedExpense("REPAIR", "2026-06-20", 20_000, 57_000);
    final String first = car;
    car = addedCar("anna", "click-0002");
    addedPaper("TAX", "2026-06-20", 1);
    addedFill("2026-06-20", 1, 1);
    addedExpense("REPAIR", "2026-06-20", 1, 2);

    costs(YEAR).body("totalCents", is(3)).body("kilometres", is(1));
    askCosts(member("anna"), first, YEAR).statusCode(200).body("totalCents", is(20_000));
  }

  @Test
  void anArchivedCarCanStillBeAsked() {
    addedExpense("REPAIR", "2026-06-20", 20_000, 57_000);
    archive(member("anna"), car).statusCode(200);

    costs(YEAR).body("totalCents", is(20_000));
  }

  @Test
  void aThousandFillsAndExpensesAreAddedUpByTheDatabase() {
    database.insertFillsAndExpenses(UUID.fromString(car), 1_000);

    final Database.Work work = database.watch(() -> costs(YEAR).body("totalCents", is(3_000)));

    assertThat(work.queries()).isBetween(1, 8);
    // The car for each of the three, and a row for each kind and month: never one for each fill
    assertThat(work.rows()).isBetween(1, 50);
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    askCosts(given(), car, YEAR).statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberCanAskWhatACarCosts(final String role) {
    final RequestSpecification other = given().auth().oauth2(TestIdentity.token("anna", role));

    askCosts(other, car, YEAR).statusCode(403);
  }
}
