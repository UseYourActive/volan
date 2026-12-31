package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.change;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.FillSteps.but;
import static com.volan.garage.testing.FillSteps.changeFill;
import static com.volan.garage.testing.FillSteps.deleteFill;
import static com.volan.garage.testing.FillSteps.fillsOf;
import static com.volan.garage.testing.FillSteps.full;
import static com.volan.garage.testing.FillSteps.listFills;
import static com.volan.garage.testing.FillSteps.notFull;
import static com.volan.garage.testing.FillSteps.note;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CatalogStandIn;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.IntFunction;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(CatalogStandIn.class)
class FillResourceTest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_NEW_YEARS_EVE = Instant.parse("2026-12-31T21:59:59Z");

  private static final int AT_ONCE = 10;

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

  /** Noted by anna for her car. */
  private String noted(final Map<String, Object> fill) {
    return note(member("anna"), car, UUID.randomUUID().toString(), fill)
        .statusCode(201)
        .extract()
        .path("fillId");
  }

  private List<Map<String, Object>> shown() {
    return listFills(member("anna"), car, "?size=100").statusCode(200).extract().path("fills");
  }

  /** Newest first; null where there is none. */
  private List<Object> consumptions() {
    return shown().stream().map(fill -> fill.get("consumptionPer100Km")).toList();
  }

  @Test
  void aNotedFillIsTheFirstOfTheListWordForWord() {
    noted(full("2026-05-01", 9_000, 30_000));

    final ValidatableResponse answer =
        note(member("anna"), car, "click-0002", full("2026-05-02", 10_000, 30_000)).statusCode(201);

    final Map<String, Object> fill = answer.extract().path("$");
    answer.header("Location", endsWith(fillsOf(car) + "/" + fill.get("fillId")));
    final Map<String, Object> expected = new HashMap<>(full("2026-05-02", 10_000, 30_000));
    expected.put("fillId", fill.get("fillId"));
    expected.put("missedBefore", false);
    expected.put("consumptionPer100Km", 3_000);
    assertThat(fill).isEqualTo(expected);
    assertThat(shown()).hasSize(2).first().isEqualTo(expected);
  }

  @Test
  void theConsumptionIsWhatWasFilledSinceTheLastFullTank() {
    noted(full("2026-05-02", 10_000, 30_000));
    noted(notFull("2026-05-09", 10_400, 20_000));
    noted(full("2026-05-16", 10_800, 28_000));

    assertThat(consumptions()).containsExactly(6_000, null, null);
    // Absent and not null, as the contract says
    listFills(member("anna"), car, "").body("fills[1]", not(hasKey("consumptionPer100Km")));
  }

  @Test
  void afterAMissedFillItIsCalculatedAgainFromTheNextFullTank() {
    noted(full("2026-05-02", 10_000, 30_000));
    noted(but(notFull("2026-05-09", 10_400, 20_000), "missedBefore", true));
    noted(full("2026-05-16", 10_800, 28_000));
    noted(full("2026-05-23", 11_300, 35_000));

    assertThat(consumptions()).containsExactly(7_000, null, null, null);
  }

  @Test
  void aFillOfPetrolChangesNothingInTheConsumptionOfLpg() {
    noted(full("2026-05-02", 10_000, 30_000));
    noted(full("2026-05-16", 10_800, 48_000));
    assertThat(consumptions()).containsExactly(6_000, null);

    noted(but(but(full("2026-05-09", 10_400, 40_000), "fuel", "PETROL"), "missedBefore", true));

    assertThat(consumptions()).containsExactly(6_000, null, null);
  }

  @Test
  void aChangeInTheMiddleShowsInTheLaterFills() {
    noted(full("2026-05-02", 10_000, 30_000));
    final String middle = noted(notFull("2026-05-09", 10_400, 20_000));
    noted(full("2026-05-16", 10_800, 28_000));

    changeFill(member("anna"), car, middle, notFull("2026-05-09", 10_400, 12_000)).statusCode(200);
    assertThat(consumptions()).containsExactly(5_000, null, null);

    // 12 l on 400 km, then 28 l on 400 km
    changeFill(member("anna"), car, middle, full("2026-05-09", 10_400, 12_000))
        .statusCode(200)
        .body("consumptionPer100Km", is(3_000));
    assertThat(consumptions()).containsExactly(7_000, 3_000, null);

    deleteFill(member("anna"), car, middle).statusCode(204);
    assertThat(consumptions()).containsExactly(3_500, null);
    deleteFill(member("anna"), car, middle).statusCode(404).body("code", is("FILL_NOT_FOUND"));
  }

  @Test
  void aChangeReplacesEverythingAndNoOtherFill() {
    final String kept = noted(full("2026-05-01", 9_000, 30_000));
    final String changed = noted(full("2026-05-02", 10_000, 30_000));
    final Map<String, Object> wanted =
        Map.of(
            "filledOn",
            "2026-05-03",
            "odometerKm",
            10_001,
            "fuel",
            "PETROL",
            "amountMilli",
            1,
            "totalCents",
            0,
            "full",
            false,
            "missedBefore",
            true);

    for (int again = 0; again < 2; again++) {
      changeFill(member("anna"), car, changed, wanted).statusCode(200);
      assertThat(shown().getFirst()).containsAllEntriesOf(wanted).containsEntry("fillId", changed);
    }

    assertThat(shown().getLast())
        .containsAllEntriesOf(full("2026-05-01", 9_000, 30_000))
        .containsEntry("fillId", kept);
  }

  @Test
  void aLaterDayNeverHasFewerKilometres() {
    noted(full("2026-05-02", 10_000, 30_000));

    // Also with another fuel: it is the same car
    doesNotFit(but(full("2026-05-03", 9_999, 30_000), "fuel", "PETROL"));
    doesNotFit(full("2026-05-01", 10_001, 30_000));

    noted(full("2026-05-03", 10_000, 30_000));
    noted(full("2026-05-01", 10_000, 30_000));
    // On one day nobody knows what was first
    noted(full("2026-05-02", 10_000, 30_000));
  }

  private void doesNotFit(final Map<String, Object> fill) {
    final var before = database.fills();
    note(member("anna"), car, UUID.randomUUID().toString(), fill)
        .statusCode(422)
        .body("code", is("ODOMETER_DOES_NOT_FIT"));
    assertThat(database.fills()).isEqualTo(before);
  }

  @Test
  void aChangedFillHasToFitTheOthersButNotItself() {
    noted(full("2026-05-02", 10_000, 30_000));
    final String last = noted(full("2026-05-09", 10_400, 30_000));

    changeFill(member("anna"), car, last, full("2026-05-09", 9_999, 30_000))
        .statusCode(422)
        .body("code", is("ODOMETER_DOES_NOT_FIT"));
    assertThat(shown().getFirst()).containsEntry("odometerKm", 10_400);

    changeFill(member("anna"), car, last, full("2026-05-10", 10_300, 30_000)).statusCode(200);
  }

  @Test
  void theKilometresOfAnotherCarDoNotMatter() {
    noted(full("2026-05-02", 10_000, 30_000));
    final String other = addedCar("anna", "click-0002");

    note(member("anna"), other, "click-0001", full("2026-05-03", 5, 30_000)).statusCode(201);

    assertThat(shown()).hasSize(1);
  }

  @Test
  void withoutAFuelItIsTheOneOfTheCar() {
    final Map<String, Object> withoutFuel = but(full("2026-05-02", 10_000, 30_000), "fuel", null);
    note(member("anna"), car, "click-0001", withoutFuel)
        .statusCode(422)
        .body("code", is("FUEL_MISSING"));
    assertThat(database.fills()).isEmpty();
    final String said = noted(full("2026-05-01", 9_000, 30_000));
    changeFill(member("anna"), car, said, withoutFuel)
        .statusCode(422)
        .body("code", is("FUEL_MISSING"));

    change(member("anna"), car, Map.of("name", "Old van", "fuel", "DIESEL")).statusCode(200);

    final String fill =
        note(member("anna"), car, "click-0001", withoutFuel)
            .statusCode(201)
            .body("fuel", is("DIESEL"))
            .extract()
            .path("fillId");

    // The fill keeps its fuel when the car gets another, and the click is still the same
    change(member("anna"), car, Map.of("name", "Old van")).statusCode(200);
    note(member("anna"), car, "click-0001", withoutFuel)
        .statusCode(201)
        .body("fillId", is(fill))
        .body("fuel", is("DIESEL"));
  }

  @Test
  void aRepeatedClickIsOneFill() {
    final Map<String, Object> fill = full("2026-05-02", 10_000, 30_000);

    final List<String> ids =
        atOnce(
            _ ->
                note(member("anna"), car, "click-0001", fill)
                    .statusCode(201)
                    .extract()
                    .path("fillId"));

    assertThat(ids).hasSize(AT_ONCE).containsOnly(ids.getFirst());
    assertThat(database.fills()).hasSize(1);
  }

  @Test
  void aKeyUsedForAnotherFillIsAConflict() {
    note(member("anna"), car, "click-0001", full("2026-05-02", 10_000, 30_000)).statusCode(201);

    note(member("anna"), car, "click-0001", full("2026-05-02", 10_000, 30_001))
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));

    assertThat(database.fills()).hasSize(1);
  }

  /** Each alone would fit; whichever comes first refuses the other ones. */
  @Test
  void fillsAtTheSameMomentStillFitTogether() {
    final List<Integer> answers =
        atOnce(
            i ->
                note(
                        member("anna"),
                        car,
                        "click-000" + i,
                        full("2026-05-1" + i, 10_000 - i, 30_000))
                    .extract()
                    .statusCode());

    assertThat(answers).containsOnlyOnce(201).containsOnly(201, 422);
    assertThat(database.fills()).hasSize(1);
  }

  private static <T> List<T> atOnce(final IntFunction<T> work) {
    final CyclicBarrier start = new CyclicBarrier(AT_ONCE);
    try (ExecutorService people = Executors.newFixedThreadPool(AT_ONCE)) {
      final List<CompletableFuture<T>> calls =
          IntStream.range(0, AT_ONCE)
              .mapToObj(
                  i ->
                      CompletableFuture.supplyAsync(
                          () -> {
                            await(start);
                            return work.apply(i);
                          },
                          people))
              .toList();
      return calls.stream().map(CompletableFuture::join).toList();
    }
  }

  private static void await(final CyclicBarrier start) {
    try {
      start.await(10, TimeUnit.SECONDS);
    } catch (final Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void theConsumptionDoesNotDependOnTheSizeOfThePages() {
    noted(full("2026-05-02", 10_000, 30_000));
    noted(notFull("2026-05-09", 10_400, 20_000));
    noted(full("2026-05-16", 10_800, 28_000));
    // Three on one day, two of them at the same kilometres
    noted(but(full("2026-05-23", 11_300, 35_000), "fuel", "PETROL"));
    noted(full("2026-05-23", 11_300, 35_000));
    noted(full("2026-05-23", 11_350, 5_000));
    final List<Map<String, Object>> large = shown();
    assertThat(consumptions()).containsExactly(10_000, 7_000, null, 6_000, null, null);

    for (int size = 1; size <= large.size(); size++) {
      assertThat(inPagesOf(size)).as("pages of %d", size).isEqualTo(large);
    }
  }

  private List<Map<String, Object>> inPagesOf(final int size) {
    final List<Map<String, Object>> all = new ArrayList<>();
    String after = "";
    while (after != null) {
      final var page = listFills(member("anna"), car, "?size=" + size + after).statusCode(200);
      final List<Map<String, Object>> fills = page.extract().path("fills");
      assertThat(fills).isNotEmpty().hasSizeLessThanOrEqualTo(size);
      all.addAll(fills);
      final String next = page.extract().path("nextAfter");
      after = next == null ? null : "&after=" + next;
    }
    return all;
  }

  @Test
  void theNextPageAlsoComesWhenTheLastFillOfThePageIsDeleted() {
    final String first = noted(full("2026-05-02", 10_000, 30_000));
    final String second = noted(full("2026-05-09", 10_400, 20_000));
    final String next = listFills(member("anna"), car, "?size=1").extract().path("nextAfter");
    deleteFill(member("anna"), car, second).statusCode(204);

    listFills(member("anna"), car, "?size=1&after=" + next)
        .statusCode(200)
        .body("fills.fillId", contains(first))
        .body("$", not(hasKey("nextAfter")));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"size=0", "size=101", "after=1", "after=2026-02-30_1_1", "after=2026-05-02_1"})
  void aPageThatCannotBeIsRefused(final String query) {
    listFills(member("anna"), car, "?" + query).statusCode(400).body("code", is("INVALID_REQUEST"));
  }

  @ParameterizedTest
  @CsvSource({
    "odometerKm, 0, 2000000",
    "amountMilli, 1, 1000000",
    "totalCents, 0, 10000000",
  })
  void aNumberIsAcceptedUpToItsLimitsAndNotBeyond(
      final String field, final int least, final int most) {
    final Map<String, Object> fill = full("2026-05-02", 10_000, 30_000);
    for (final int allowed : List.of(least, most)) {
      final String id = noted(but(fill, field, allowed));
      assertThat(shown().getFirst()).containsEntry(field, allowed);
      deleteFill(member("anna"), car, id).statusCode(204);
    }
    isRefused(but(fill, field, least - 1), field);
    isRefused(but(fill, field, most + 1), field);
  }

  @ParameterizedTest
  @ValueSource(strings = {"filledOn", "odometerKm", "amountMilli", "totalCents", "full"})
  void whatEveryFillNeedsCannotBeLeftOut(final String field) {
    isRefused(but(full("2026-05-02", 10_000, 30_000), field, null), field);
  }

  @Test
  void aFuelNobodyKnowsIsRefused() {
    isRefused(but(full("2026-05-02", 10_000, 30_000), "fuel", "WATER"), "fuel");
  }

  @Test
  void theDayIsNotInTheFutureByTheCalendarInBulgaria() {
    isRefused(full("2027-01-01", 10_000, 30_000), "filledOn");
    noted(full("2026-12-31", 10_000, 30_000));

    stopTheClockAt(LATE_ON_NEW_YEARS_EVE.plusSeconds(1));

    noted(full("2027-01-01", 10_000, 30_000));
    isRefused(full("2027-01-02", 10_000, 30_000), "filledOn");
  }

  @Test
  void theEarliestDayIsInTheYear1900() {
    isRefused(full("1899-12-31", 10_000, 30_000), "filledOn");
    isRefused(full("-999999999-01-01", 10_000, 30_000), "filledOn");
    noted(full("1900-01-01", 10_000, 30_000));
  }

  /** By noting and by changing. */
  private void isRefused(final Map<String, Object> wrong, final String field) {
    final String fill = noted(full("2026-05-02", 10_000, 30_000));
    final var before = database.fills();

    for (final var answer :
        List.of(
            note(member("anna"), car, "click-9999", wrong),
            changeFill(member("anna"), car, fill, wrong))) {
      answer
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", contains(field));
    }
    assertThat(database.fills()).isEqualTo(before);
    deleteFill(member("anna"), car, fill).statusCode(204);
  }

  @Test
  void aStrangerCannotListFills() {
    noted(full("2026-05-02", 10_000, 30_000));

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      listFills(member("boris"), unknown, "")
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"))
          .body("$", not(hasKey("fills")));
    }
  }

  @Test
  void aStrangerCannotNoteAFill() {
    noted(full("2026-05-02", 10_000, 30_000));
    final var before = database.fills();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      note(member("boris"), unknown, "click-0001", full("2026-05-03", 10_100, 30_000))
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"));
    }
    assertThat(database.fills()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotChangeAFill() {
    final String hers = noted(full("2026-05-02", 10_000, 30_000));
    final String his = addedCar("boris", "click-0001");
    final var before = database.fills();
    final Map<String, Object> wanted = full("2026-05-03", 10_100, 30_000);

    for (final Object fill : List.of(hers, UUID.randomUUID())) {
      changeFill(member("boris"), car, fill, wanted)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"));
      changeFill(member("boris"), his, fill, wanted)
          .statusCode(404)
          .body("code", is("FILL_NOT_FOUND"));
    }
    assertThat(database.fills()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotDeleteAFill() {
    final String hers = noted(full("2026-05-02", 10_000, 30_000));
    final String his = addedCar("boris", "click-0001");
    final var before = database.fills();

    for (final Object fill : List.of(hers, UUID.randomUUID())) {
      deleteFill(member("boris"), car, fill).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      deleteFill(member("boris"), his, fill).statusCode(404).body("code", is("FILL_NOT_FOUND"));
    }
    assertThat(database.fills()).isEqualTo(before);
  }

  @Test
  void theFillsOfAnArchivedCarAreShownAndNotChanged() {
    final String fill = noted(full("2026-05-02", 10_000, 30_000));
    archive(member("anna"), car).statusCode(200);
    final var before = database.fills();
    final Map<String, Object> wanted = full("2026-05-03", 10_100, 30_000);

    for (final var answer :
        List.of(
            note(member("anna"), car, "click-0002", wanted),
            changeFill(member("anna"), car, fill, wanted),
            deleteFill(member("anna"), car, fill))) {
      answer.statusCode(409).body("code", is("CAR_ARCHIVED"));
    }
    assertThat(database.fills()).isEqualTo(before);
    assertThat(shown()).hasSize(1);
  }

  @Test
  void aCarWithoutFillsHasAnEmptyList() {
    listFills(member("anna"), car, "")
        .statusCode(200)
        .body("fills", empty())
        .body("$", not(hasKey("nextAfter")));
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    everyOperationAnswers(401, null);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasFills(final String role) {
    everyOperationAnswers(403, TestIdentity.token("anna", role));
  }

  private void everyOperationAnswers(final int status, final String token) {
    final String fill = noted(full("2026-05-02", 10_000, 30_000));
    final var before = database.fills();
    final Map<String, Object> wanted = full("2026-05-03", 10_100, 30_000);

    listFills(with(token), car, "").statusCode(status);
    note(with(token), car, "click-0002", wanted).statusCode(status);
    changeFill(with(token), car, fill, wanted).statusCode(status);
    deleteFill(with(token), car, fill).statusCode(status);

    assertThat(database.fills()).isEqualTo(before);
  }

  private static RequestSpecification with(final String token) {
    return token == null ? given() : given().auth().oauth2(token);
  }

  @Test
  void aListHasTwentyFillsWhenNobodySaysHowMany() {
    for (int i = 0; i < 21; i++) {
      noted(full("2026-05-02", 10_000 + i, 30_000));
    }

    listFills(member("anna"), car, "").body("fills", hasSize(20)).body("$", hasKey("nextAfter"));
  }
}
