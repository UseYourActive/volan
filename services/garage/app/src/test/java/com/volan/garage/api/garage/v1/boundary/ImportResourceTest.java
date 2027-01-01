package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.change;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.FillSteps.but;
import static com.volan.garage.testing.FillSteps.changeFill;
import static com.volan.garage.testing.FillSteps.deleteFill;
import static com.volan.garage.testing.FillSteps.full;
import static com.volan.garage.testing.FillSteps.listFills;
import static com.volan.garage.testing.FillSteps.note;
import static com.volan.garage.testing.ImportSteps.checkBody;
import static com.volan.garage.testing.ImportSteps.checkFills;
import static com.volan.garage.testing.ImportSteps.importBody;
import static com.volan.garage.testing.ImportSteps.importFills;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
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
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ImportResourceTest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_NEW_YEARS_EVE = Instant.parse("2026-12-31T21:59:59Z");

  private static final Map<String, Object> NEW = Map.of("state", "NEW");
  private static final Map<String, Object> THERE = Map.of("state", "ALREADY_THERE");

  private static final List<Map<String, Object>> THREE =
      List.of(
          full("2026-05-02", 10_000, 30_000),
          full("2026-05-09", 10_400, 20_000),
          full("2026-05-16", 10_800, 28_000));

  private static final int AT_ONCE = 10;

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    QuarkusMock.installMockForType(Clock.fixed(LATE_ON_NEW_YEARS_EVE, ZoneOffset.UTC), Clock.class);
    car = addedCar("anna", "click-0001");
  }

  private static Map<String, Object> invalid(final String field) {
    return Map.of("state", "REFUSED", "code", "INVALID_FIELD", "field", field);
  }

  private static Map<String, Object> contradicting(final String day, final int km) {
    return Map.of(
        "state",
        "REFUSED",
        "code",
        "ODOMETER_DOES_NOT_FIT",
        "contradicts",
        Map.of("filledOn", day, "odometerKm", km));
  }

  /** What is said about each; whole maps, so nothing stands there that does not belong to it. */
  private List<Map<String, Object>> checked(final List<Map<String, Object>> fills) {
    return checkFills(member("anna"), car, fills).statusCode(200).extract().path("fills");
  }

  private ValidatableResponse imported(final String key, final List<Map<String, Object>> fills) {
    return importFills(member("anna"), car, key, fills);
  }

  private List<Map<String, Object>> shown() {
    return listFills(member("anna"), car, "?size=100").statusCode(200).extract().path("fills");
  }

  private static List<Map<String, Object>> many(final int howMany) {
    final LocalDate first = LocalDate.of(2020, 1, 1);
    return IntStream.range(0, howMany)
        .mapToObj(i -> full(first.plusDays(i).toString(), 1_000 + i, 30_000))
        .toList();
  }

  @Test
  void aCheckSaysThatThreeGoodFillsAreNewAndSavesNothing() {
    note(member("anna"), car, "click-0002", full("2026-04-01", 9_000, 30_000)).statusCode(201);
    final var before = database.fills();

    assertThat(checked(THREE)).containsExactly(NEW, NEW, NEW);

    assertThat(database.fills()).isEqualTo(before);
    assertThat(database.count("t_import")).isZero();
  }

  @Test
  void anImportSavesAllOfThemWithTheirConsumption() {
    final Map<String, Object> done =
        imported("click-0001", THREE).statusCode(201).extract().path("$");

    assertThat(done)
        .containsOnlyKeys("importId", "importedAt", "kind", "entries")
        .containsEntry("importedAt", "2026-12-31T21:59:59Z")
        .containsEntry("kind", "FILLS")
        .containsEntry("entries", 3);
    assertThat(database.fills())
        .extracting(fill -> fill.get("import_id").toString())
        .containsOnly((String) done.get("importId"));
    assertThat(shown())
        .extracting(fill -> fill.get("filledOn"), fill -> fill.get("consumptionPer100Km"))
        .containsExactly(
            tuple("2026-05-16", 7_000), tuple("2026-05-09", 5_000), tuple("2026-05-02", null));
    assertThat(shown().getFirst()).containsAllEntriesOf(THREE.getLast());
  }

  @Test
  void theSameFillsAgainMakeNoDoubles() {
    imported("click-0001", THREE).statusCode(201);
    final var before = database.fills();

    assertThat(checked(THREE)).containsExactly(THERE, THERE, THERE);
    imported("click-0002", THREE).statusCode(409).body("code", is("IMPORT_CHECK_OUTDATED"));

    assertThat(before).hasSize(3);
    assertThat(database.fills()).isEqualTo(before);
    assertThat(database.count("t_import")).isEqualTo(1);
  }

  @Test
  void anImportedFillThatWasChangedDoesNotComeBack() {
    imported("click-0001", THREE).statusCode(201);
    final Object middle = shown().get(1).get("fillId");

    changeFill(member("anna"), car, middle, full("2026-05-10", 10_500, 21_000)).statusCode(200);

    assertThat(checked(THREE)).containsExactly(THERE, THERE, THERE);
  }

  @Test
  void aFillTypedByHandIsThereAlsoWithAnotherPrice() {
    final Map<String, Object> typed = but(THREE.get(1), "totalCents", 1);
    note(member("anna"), car, "click-0001", typed).statusCode(201);

    assertThat(checked(THREE)).containsExactly(NEW, THERE, NEW);
    // Another amount is another fill
    assertThat(checked(List.of(but(typed, "amountMilli", 20_001)))).containsExactly(NEW);
  }

  @Test
  void twoEqualEntriesAreTwoFills() {
    final List<Map<String, Object>> twice = List.of(THREE.getFirst(), THREE.getFirst());
    assertThat(checked(twice)).containsExactly(NEW, Map.of("state", "NEW", "equalNumber", 2));

    imported("click-0001", twice).statusCode(201).body("entries", is(2));

    assertThat(database.fills()).hasSize(2);
    assertThat(checked(twice)).containsExactly(THERE, THERE);
  }

  @Test
  void whatTheCheckCallsNewCanBeImportedWithoutTheRest() {
    final Map<String, Object> there = THREE.getFirst();
    note(member("anna"), car, "click-0001", there).statusCode(201);
    final List<Map<String, Object>> file = List.of(there, there, there, THREE.get(1));

    final var results = checked(file);
    assertThat(results)
        .containsExactly(
            THERE,
            Map.of("state", "NEW", "equalNumber", 2),
            Map.of("state", "NEW", "equalNumber", 3),
            NEW);
    imported("click-0002", onlyNew(file, results)).statusCode(201).body("entries", is(3));

    assertThat(database.fills()).hasSize(4);
    assertThat(checked(file)).containsExactly(THERE, THERE, THERE, THERE);
    imported("click-0003", onlyNew(file, results))
        .statusCode(409)
        .body("code", is("IMPORT_CHECK_OUTDATED"));
  }

  /** As the contract tells a client to do it. */
  private static List<Map<String, Object>> onlyNew(
      final List<Map<String, Object>> file, final List<Map<String, Object>> results) {
    return IntStream.range(0, file.size())
        .filter(i -> "NEW".equals(results.get(i).get("state")))
        .mapToObj(i -> but(file.get(i), "equalNumber", results.get(i).get("equalNumber")))
        .toList();
  }

  @Test
  void anEqualNumberNoCheckGivesIsRefused() {
    for (final int wrong : List.of(0, 1_001)) {
      final var body = Map.of("fills", List.of(but(THREE.getFirst(), "equalNumber", wrong)));
      checkBody(member("anna"), car, body).statusCode(400);
      importBody(member("anna"), car, "click-0001", body).statusCode(400);
    }
    assertThat(database.fills()).isEmpty();
  }

  @Test
  void aBadEntryIsRefusedByItsFieldAndTheGoodOnesStayNew() {
    final Map<String, Object> good = THREE.get(1);

    assertThat(
            checked(
                List.of(
                    THREE.get(0),
                    but(good, "amountMilli", 0),
                    but(good, "odometerKm", 2_000_001),
                    but(good, "filledOn", null),
                    but(good, "filledOn", "2027-01-01"),
                    THREE.get(1),
                    but(good, "odometerKm", 4_294_967_296L + 10_400),
                    THREE.get(2))))
        .containsExactly(
            NEW,
            invalid("amountMilli"),
            invalid("odometerKm"),
            invalid("filledOn"),
            invalid("filledOn"),
            NEW,
            invalid("odometerKm"),
            NEW);
  }

  @Test
  void kilometresThatDoNotFitNameTheOtherFillInBothOrders() {
    note(member("anna"), car, "click-0001", full("2026-05-20", 11_000, 30_000)).statusCode(201);
    final List<Map<String, Object>> entries = new ArrayList<>(THREE);
    entries.add(full("2026-05-12", 10_399, 30_000));
    entries.add(full("2026-05-21", 10_999, 30_000));
    final List<Map<String, Object>> expected =
        List.of(
            NEW,
            NEW,
            NEW,
            contradicting("2026-05-09", 10_400),
            contradicting("2026-05-20", 11_000));

    assertThat(checked(entries)).isEqualTo(expected);
    assertThat(checked(entries.reversed())).isEqualTo(expected.reversed());
  }

  @Test
  void anEntryWithoutAFuelGetsTheOneOfTheCar() {
    final List<Map<String, Object>> withoutFuel = List.of(but(THREE.getFirst(), "fuel", null));
    assertThat(checked(withoutFuel))
        .containsExactly(Map.of("state", "REFUSED", "code", "FUEL_MISSING"));

    change(member("anna"), car, Map.of("name", "Old van", "fuel", "DIESEL")).statusCode(200);

    assertThat(checked(withoutFuel)).containsExactly(NEW);
    imported("click-0001", withoutFuel).statusCode(201);
    assertThat(shown().getFirst()).containsEntry("fuel", "DIESEL");

    // The click is still the same when the car gets another fuel
    change(member("anna"), car, Map.of("name", "Old van")).statusCode(200);
    imported("click-0001", withoutFuel).statusCode(201);
  }

  @Test
  void oneEntryThatIsNotNewKeepsAllOthersOut() {
    note(member("anna"), car, "click-0001", THREE.getFirst()).statusCode(201);
    final var before = database.fills();

    for (final Map<String, Object> notNew :
        List.of(
            THREE.getFirst(),
            but(THREE.getFirst(), "amountMilli", 0),
            but(THREE.getFirst(), "fuel", null),
            full("2026-05-03", 9_999, 30_000))) {
      imported("click-0002", List.of(THREE.get(1), notNew, THREE.get(2)))
          .statusCode(409)
          .body("code", is("IMPORT_CHECK_OUTDATED"));
    }

    assertThat(database.fills()).isEqualTo(before);
    assertThat(database.count("t_import")).isZero();
    // The key was not used up
    imported("click-0002", List.of(THREE.get(1), THREE.get(2))).statusCode(201);
  }

  @Test
  void aRepeatedClickIsOneImport() {
    final CyclicBarrier start = new CyclicBarrier(AT_ONCE);
    final List<Map<String, Object>> answers;
    try (ExecutorService people = Executors.newFixedThreadPool(AT_ONCE)) {
      final List<CompletableFuture<Map<String, Object>>> calls =
          IntStream.range(0, AT_ONCE)
              .mapToObj(
                  _ ->
                      CompletableFuture.supplyAsync(
                          () -> {
                            await(start);
                            return imported("click-0001", THREE)
                                .statusCode(201)
                                .extract()
                                .<Map<String, Object>>path("$");
                          },
                          people))
              .toList();
      answers = calls.stream().map(CompletableFuture::join).toList();
    }

    assertThat(answers).hasSize(AT_ONCE).containsOnly(answers.getFirst());
    assertThat(database.count("t_import")).isEqualTo(1);
    assertThat(database.fills()).hasSize(3);
  }

  private static void await(final CyclicBarrier start) {
    try {
      start.await(10, TimeUnit.SECONDS);
    } catch (final Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aKeyUsedForOtherContentIsAConflict() {
    imported("click-0001", THREE).statusCode(201);

    for (final List<Map<String, Object>> other :
        List.of(
            THREE.subList(0, 2),
            List.of(THREE.get(0), THREE.get(1), but(THREE.get(2), "totalCents", 1)),
            List.of(THREE.get(0), THREE.get(1), but(THREE.get(2), "amountMilli", 0)))) {
      imported("click-0001", other).statusCode(409).body("code", is("IDEMPOTENCY_KEY_REUSED"));
    }
    assertThat(database.fills()).hasSize(3);
  }

  @Test
  void aRepeatedClickSaysHowManyEntriesAreLeft() {
    imported("click-0001", THREE).statusCode(201);
    deleteFill(member("anna"), car, shown().getFirst().get("fillId")).statusCode(204);

    imported("click-0001", THREE).statusCode(201).body("entries", is(2));
  }

  @Test
  void aThousandEntriesAreTheMost() {
    assertThat(checked(many(1_000))).hasSize(1_000).containsOnly(NEW);
    imported("click-0001", many(1_000)).statusCode(201).body("entries", is(1_000));
    assertThat(database.fills()).hasSize(1_000);

    isRefused(Map.of("fills", many(1_001)));
  }

  @Test
  void aRequestWithoutEntriesIsRefused() {
    isRefused(Map.of("fills", List.of()));
    isRefused(Map.of());
    isRefused("{\"fills\": null}");
    isRefused(Map.of("fills", Collections.singletonList(null)));
  }

  private void isRefused(final Object body) {
    final int before = database.count("t_fill");
    for (final var answer :
        List.of(
            checkBody(member("anna"), car, body),
            importBody(member("anna"), car, "click-9999", body))) {
      answer
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", contains("fills"));
    }
    assertThat(database.count("t_fill")).isEqualTo(before);
  }

  @Test
  void aThousandFillsNeedAsManyStatementsAsTen() {
    final String other = addedCar("anna", "click-0002");

    final var checkOfTen =
        database.watch(() -> checkFills(member("anna"), car, many(10)).statusCode(200));
    final var checkOfAThousand =
        database.watch(() -> checkFills(member("anna"), other, many(1_000)).statusCode(200));
    final var importOfTen =
        database.watch(
            () -> importFills(member("anna"), car, "click-0001", many(10)).statusCode(201));
    final var importOfAThousand =
        database.watch(
            () -> importFills(member("anna"), other, "click-0001", many(1_000)).statusCode(201));

    assertThat(checkOfAThousand.queries()).isEqualTo(checkOfTen.queries()).isBetween(1, 3);
    assertThat(importOfAThousand.queries()).isEqualTo(importOfTen.queries()).isBetween(1, 8);
  }

  @Test
  void aStrangerCannotTellTheCarFromOneThatDoesNotExist() {
    imported("click-0001", THREE).statusCode(201);
    final var before = database.fills();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      for (final var answer :
          List.of(
              checkFills(member("boris"), unknown, THREE),
              importFills(member("boris"), unknown, "click-0001", THREE),
              importFills(member("boris"), unknown, "click-0002", many(3)))) {
        answer
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"))
            .body("$", not(hasKey("fills")))
            .body("$", not(hasKey("importId")));
      }
    }
    assertThat(database.fills()).isEqualTo(before);
    assertThat(database.count("t_import")).isEqualTo(1);
  }

  @Test
  void anArchivedCarTakesNothingOver() {
    archive(member("anna"), car).statusCode(200);

    for (final var answer :
        List.of(checkFills(member("anna"), car, THREE), imported("click-0001", THREE))) {
      answer.statusCode(409).body("code", is("CAR_ARCHIVED"));
    }
    assertThat(database.fills()).isEmpty();
    assertThat(database.count("t_import")).isZero();
  }

  @Test
  void bothPathsAreClosedWithoutAToken() {
    bothAnswer(401, null);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberTakesSomethingOver(final String role) {
    bothAnswer(403, TestIdentity.token("anna", role));
  }

  private void bothAnswer(final int status, final String token) {
    checkFills(with(token), car, THREE).statusCode(status);
    importFills(with(token), car, "click-0001", THREE).statusCode(status);

    assertThat(database.fills()).isEmpty();
    assertThat(database.count("t_import")).isZero();
  }

  private static RequestSpecification with(final String token) {
    return token == null ? given() : given().auth().oauth2(token);
  }
}
