package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.CARS;
import static com.volan.garage.testing.CarSteps.add;
import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.change;
import static com.volan.garage.testing.CarSteps.detailsIn;
import static com.volan.garage.testing.CarSteps.list;
import static com.volan.garage.testing.CarSteps.listArchived;
import static com.volan.garage.testing.CarSteps.makeAndModel;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.open;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.ShareSteps.shared;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarRight;
import com.volan.garage.bm.car.entity.ReadableCarPageDO;
import com.volan.garage.testing.Database;
import com.volan.testdata.NewCar;
import com.volan.testdata.TestData;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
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
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class CarResourceTest {

  private static final Instant NEW_YEARS_EVE = Instant.parse("2026-12-31T23:59:59Z");
  private static final Map<String, Object> FULL =
      Map.of(
          "name", "Old van",
          "plate", "TEST 002",
          "makeKey", "toyota",
          "make", "Toyota",
          "modelKey", "corolla",
          "model", "Corolla",
          "year", 2015,
          "fuel", "DIESEL");

  private static final Map<String, Object> A3_ROW =
      Map.of("make_key", "audi", "make", "Audi", "model_key", "a3", "model", "A3");

  @Inject Database database;
  @Inject CarBF cars;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockAt(NEW_YEARS_EVE);
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  @Test
  void anAddedCarIsTheFirstOfTheList() {
    addedCar("anna", "click-0001");

    final var answer = add(member("anna"), "click-0002", "Old van", " test 002 ").statusCode(201);
    final JsonPath car = answer.extract().jsonPath();

    answer.header("Location", endsWith(CARS + "/" + car.getString("carId")));
    assertThat(car.getString("name")).isEqualTo("Old van");
    assertThat(car.getString("plate")).isEqualTo("TEST 002");
    list(member("anna")).body("cars.name", contains("Old van", "Family car"));
    // Word for word what adding it answered, also the moment
    assertThat(list(member("anna")).extract().<Map<String, Object>>path("cars[0]"))
        .isEqualTo(car.getMap("$"));
  }

  @Test
  void aCarNeedsNoPlate() {
    add(member("anna"), "click-0001", "Trailer", null)
        .statusCode(201)
        .body("$", not(hasKey("plate")));
    add(member("anna"), "click-0002", "Trailer", "   ")
        .statusCode(201)
        .body("$", not(hasKey("plate")));
  }

  @Test
  void nobodySeesTheCarOfAnother() {
    addedCar("anna", "click-0001");

    list(member("boris")).body("cars", empty()).body("$", not(hasKey("nextAfter")));

    // The same key of another person is another car, and says nothing about the first one
    final String his =
        add(member("boris"), "click-0001", "Trailer", null).statusCode(201).extract().path("carId");
    list(member("boris")).body("cars.carId", contains(his));
    list(member("anna")).body("cars.name", contains("Family car"));
  }

  @Test
  void theCarBelongsToTheNumberOfThePersonAndNotToTheName() {
    final String before = TestIdentity.tokenNamed("anna@example.com", "4711", "member");
    final String after = TestIdentity.tokenNamed("anna.new@example.com", "4711", "member");
    final String sameName = TestIdentity.tokenNamed("anna@example.com", "4712", "member");

    add(given().auth().oauth2(before), "click-0001", "Family car", null).statusCode(201);

    list(given().auth().oauth2(after)).body("cars.name", contains("Family car"));
    list(given().auth().oauth2(sameName)).body("cars", empty());
  }

  @Test
  void aTokenWithoutTheNumberOfAPersonIsRefused() {
    final RequestSpecification nobody =
        given().auth().oauth2(TestIdentity.tokenNamed("anna@example.com", null, "member"));

    nobody.get(CARS).then().statusCode(401);
  }

  @Test
  void tenClicksAtTheSameMomentAreOneCar() throws InterruptedException {
    final CountDownLatch start = new CountDownLatch(1);
    try (ExecutorService people = Executors.newFixedThreadPool(10)) {
      final List<CompletableFuture<String>> clicks =
          IntStream.range(0, 10)
              .mapToObj(
                  _ ->
                      CompletableFuture.supplyAsync(
                          () -> {
                            await(start);
                            return addedCar("anna", "click-0001");
                          },
                          people))
              .toList();
      start.countDown();

      assertThat(clicks.stream().map(CompletableFuture::join).distinct()).hasSize(1);
    }
    assertThat(database.count("t_car")).isEqualTo(1);
    assertThat(database.count("t_outbox")).isEqualTo(1);
  }

  private static void await(final CountDownLatch start) {
    try {
      start.await();
    } catch (final InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aRepeatedClickIsRecognisedHoweverThePlateIsTyped() {
    final String first = addedCar("anna", "click-0001");

    add(member("anna"), "click-0001", "Family car", " test 001")
        .statusCode(201)
        .body("carId", is(first));
  }

  @Test
  void aKeyUsedForAnotherCarIsAConflict() {
    addedCar("anna", "click-0001");

    add(member("anna"), "click-0001", "Old van", "TEST 001")
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));
    add(member("anna"), "click-0001", "Family car", "TEST 002")
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));
    add(member("anna"), "click-0001", "Family car", null)
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));
    assertThat(database.count("t_car")).isEqualTo(1);
  }

  @Test
  void theOthersHearOnceAboutEachCarAndOnlyWhoseItIs() {
    final String first = addedCar("anna", "click-0001");
    addedCar("anna", "click-0001");
    final String second = addedCar("anna", "click-0002");

    for (final String car : List.of(first, second)) {
      assertThat(database.events(car)).containsExactly("CarAdded");
      assertThat(JsonPath.from(database.payloads(car).getFirst()).getMap("$"))
          .isEqualTo(Map.of("carId", car, "ownerId", "anna"));
    }
    assertThat(database.count("t_outbox")).isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "   ", "Family\ncar", "Family\u0000car"})
  void aNameThatSaysNothingIsRefused(final String name) {
    refusedBecauseOf("name", name, "TEST 001");
  }

  @Test
  void theLongestNameAndPlateAreAccepted() {
    add(member("anna"), "click-0001", "n".repeat(60), "p".repeat(12))
        .statusCode(201)
        .body("name", is("n".repeat(60)))
        .body("plate", is("P".repeat(12)));
    // As one text, twelve of these become twenty-four capitals
    add(member("anna"), "click-0002", "Family car", "ß".repeat(12)).statusCode(201);
  }

  @Test
  void oneCharacterMoreIsRefused() {
    refusedBecauseOf("name", "n".repeat(61), "TEST 001");
    refusedBecauseOf("plate", "Family car", "p".repeat(13));
  }

  private void refusedBecauseOf(final String field, final String name, final String plate) {
    add(member("anna"), "click-0001", name, plate)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", not(empty()))
        .body("errors.field", everyItem(is(field)));
    assertThat(database.count("t_car")).isZero();
  }

  @Test
  void aCarWithoutANameOrAKeyIsRefused() {
    member("anna")
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .body("{\"plate\":\"TEST 001\"}")
        .post(CARS)
        .then()
        .statusCode(400)
        .body("errors.field", contains("name"));
    member("anna")
        .contentType(ContentType.JSON)
        .body("{\"name\":\"Family car\"}")
        .post(CARS)
        .then()
        .statusCode(400)
        .body("errors.field", contains("idempotencyKey"));
  }

  @Test
  void theListComesInPagesNewestFirst() {
    final String first = addedCar("anna", "click-0001");
    final String second = addedCar("anna", "click-0002");
    final String third = addedCar("anna", "click-0003");
    addedCar("boris", "click-0001");

    final Number next =
        member("anna")
            .get(CARS + "?size=2")
            .then()
            .statusCode(200)
            .body("cars.carId", contains(third, second))
            .extract()
            .path("nextAfter");

    member("anna")
        .get(CARS + "?size=2&after=" + next)
        .then()
        .body("cars.carId", contains(first))
        .body("$", not(hasKey("nextAfter")));
  }

  @Test
  void nobodyAsksForAMillionRows() {
    addedCar("anna", "click-0001");

    member("anna").get(CARS + "?size=100").then().statusCode(200).body("cars", hasSize(1));
    member("anna").get(CARS + "?size=101").then().statusCode(400);
  }

  @Test
  void aNewCarCanHaveEverythingAtOnce() {
    final String car =
        add(member("anna"), "click-0001", FULL).statusCode(201).extract().path("carId");

    final Map<String, Object> shown = open(member("anna"), car).extract().path("$");
    assertThat(shown).containsAllEntriesOf(FULL);
  }

  @Test
  void aChangedCarIsShownChangedEverywhere() {
    final String car = addedCar("anna", "click-0001");
    final Map<String, Object> before = open(member("anna"), car).extract().path("$");

    final Map<String, Object> answer =
        change(member("anna"), car, FULL).statusCode(200).extract().path("$");

    final Map<String, Object> expected = new HashMap<>(FULL);
    expected.put("carId", car);
    expected.put("createdAt", before.get("createdAt"));
    expected.put("access", "OWNER");
    assertThat(answer).isEqualTo(expected);
    assertThat(open(member("anna"), car).statusCode(200).extract().<Map<String, Object>>path("$"))
        .isEqualTo(expected);
    assertThat(list(member("anna")).extract().<Map<String, Object>>path("cars[0]"))
        .isEqualTo(expected);
  }

  @Test
  void aChangeTouchesNoOtherCar() {
    final String car = addedCar("anna", "click-0001");
    final String other = addedCar("anna", "click-0002");

    change(member("anna"), car, FULL).statusCode(200);

    open(member("anna"), other).body("name", is("Family car")).body("$", not(hasKey("make")));
  }

  @Test
  void aFieldThatIsLeftOutBecomesEmpty() {
    final String car = addedCar("anna", "click-0001");
    change(member("anna"), car, FULL).statusCode(200);

    change(member("anna"), car, Map.of("name", "Old van", "make", "  ")).statusCode(200);

    assertThat(open(member("anna"), car).extract().<Map<String, Object>>path("$"))
        .containsOnlyKeys("carId", "name", "createdAt", "access");
  }

  @Test
  void aCarFromBeforeTheNewFieldsIsShownWithoutThem() {
    final UUID car = UUID.randomUUID();
    database.insertCarFromBefore(car, "anna", "Trailer");

    assertThat(open(member("anna"), car).statusCode(200).extract().<Map<String, Object>>path("$"))
        .containsOnlyKeys("carId", "name", "createdAt", "access");
    assertThat(list(member("anna")).extract().<Map<String, Object>>path("cars[0]"))
        .containsOnlyKeys("carId", "name", "createdAt", "access");
  }

  @Test
  void aForeignCarLooksLikeNoCarAndStaysAsItIs() {
    final String hers = addedCar("anna", "click-0001");
    final List<Map<String, Object>> before = database.cars();

    for (final Object car : List.of(hers, UUID.randomUUID())) {
      open(member("boris"), car).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      change(member("boris"), car, FULL).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      archive(member("boris"), car).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      restore(member("boris"), car).statusCode(404).body("code", is("CAR_NOT_FOUND"));
    }

    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.events(hers)).containsExactly("CarAdded");
  }

  @Test
  void aForeignArchivedCarLooksLikeNoCarAndStaysArchived() {
    final String hers = addedCar("anna", "click-0001");
    archive(member("anna"), hers).statusCode(200);
    final List<Map<String, Object>> before = database.cars();

    archive(member("boris"), hers).statusCode(404).body("code", is("CAR_NOT_FOUND"));
    restore(member("boris"), hers).statusCode(404).body("code", is("CAR_NOT_FOUND"));
    change(member("boris"), hers, FULL).statusCode(404).body("code", is("CAR_NOT_FOUND"));
    listArchived(member("boris")).body("cars", empty());

    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.events(hers)).containsExactly("CarAdded", "CarArchived");
  }

  @Test
  void anArchivedCarLeavesTheListUntilItIsBroughtBack() {
    final String sold = addedCar("anna", "click-0001");
    final String used = addedCar("anna", "click-0002");
    final Map<String, Object> before = open(member("anna"), sold).extract().path("$");

    final Map<String, Object> archived =
        archive(member("anna"), sold).statusCode(200).extract().path("$");

    final Map<String, Object> expected = new HashMap<>(before);
    expected.put("archivedAt", NEW_YEARS_EVE.toString());
    assertThat(archived).isEqualTo(expected);
    assertThat(open(member("anna"), sold).extract().<Map<String, Object>>path("$"))
        .isEqualTo(expected);
    list(member("anna")).body("cars.carId", contains(used));
    listArchived(member("anna")).body("cars.carId", contains(sold));

    restore(member("anna"), sold).statusCode(204);

    list(member("anna")).body("cars.carId", contains(used, sold));
    listArchived(member("anna")).body("cars", empty());
    assertThat(open(member("anna"), sold).extract().<Map<String, Object>>path("$"))
        .isEqualTo(before);
    change(member("anna"), sold, FULL).statusCode(200);
  }

  @Test
  void archivingAndBringingBackTwiceIsLikeOnce() {
    final String car = addedCar("anna", "click-0001");
    restore(member("anna"), car).statusCode(204);
    assertThat(database.events(car)).containsExactly("CarAdded");

    final String first = archive(member("anna"), car).statusCode(200).extract().asString();
    stopTheClockAt(NEW_YEARS_EVE.plusSeconds(60));
    final String second = archive(member("anna"), car).statusCode(200).extract().asString();

    assertThat(second).isEqualTo(first);
    assertThat(database.events(car)).containsExactly("CarAdded", "CarArchived");

    restore(member("anna"), car).statusCode(204);
    restore(member("anna"), car).statusCode(204);

    assertThat(database.events(car)).containsExactly("CarAdded", "CarArchived", "CarRestored");
    assertThat(database.payloads(car).stream().map(p -> JsonPath.from(p).getMap("$")).distinct())
        .containsExactly(Map.of("carId", car, "ownerId", "anna"));
  }

  @Test
  void archivingTenTimesAtTheSameMomentIsOneEvent() throws InterruptedException {
    final String car = addedCar("anna", "click-0001");
    final CountDownLatch start = new CountDownLatch(1);
    try (ExecutorService people = Executors.newFixedThreadPool(10)) {
      final List<CompletableFuture<Void>> clicks =
          IntStream.range(0, 10)
              .mapToObj(
                  _ ->
                      CompletableFuture.runAsync(
                          () -> {
                            await(start);
                            archive(member("anna"), car).statusCode(200);
                          },
                          people))
              .toList();
      start.countDown();
      clicks.forEach(CompletableFuture::join);
    }
    assertThat(database.events(car)).containsExactly("CarAdded", "CarArchived");
  }

  @Test
  void anArchivedCarIsNotChanged() {
    final String car = addedCar("anna", "click-0001");
    archive(member("anna"), car).statusCode(200);
    final List<Map<String, Object>> before = database.cars();

    // The second one is what the car already says
    for (final Map<String, Object> details :
        List.of(FULL, Map.<String, Object>of("name", "Family car", "plate", "TEST 001"))) {
      change(member("anna"), car, details).statusCode(409).body("code", is("CAR_ARCHIVED"));
    }

    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.events(car)).containsExactly("CarAdded", "CarArchived");
  }

  @Test
  void otherFeaturesLearnWhetherACarMayBeChanged() {
    final UUID car = UUID.fromString(addedCar("anna", "click-0001"));
    assertThat(cars.getForChange(car, "anna").id()).isEqualTo(car);
    assertThatThrownBy(() -> cars.getForChange(car, "boris")).isInstanceOf(NotFoundException.class);

    archive(member("anna"), car).statusCode(200);

    assertThatThrownBy(() -> cars.getForChange(car, "anna")).isInstanceOf(ConflictException.class);
    assertThatThrownBy(() -> cars.getForChange(car, "boris")).isInstanceOf(NotFoundException.class);
  }

  @Test
  void archivedCarsComeInPagesOfTheirOwn() {
    final String first = addedCar("anna", "click-0001");
    final String used = addedCar("anna", "click-0002");
    final String third = addedCar("anna", "click-0003");
    archive(member("anna"), first).statusCode(200);
    archive(member("anna"), third).statusCode(200);

    final Number next =
        member("anna")
            .get(CARS + "?archived=true&size=1")
            .then()
            .body("cars.carId", contains(third))
            .extract()
            .path("nextAfter");
    member("anna")
        .get(CARS + "?archived=true&size=1&after=" + next)
        .then()
        .body("cars.carId", contains(first))
        .body("$", not(hasKey("nextAfter")));
    member("anna")
        .get(CARS + "?archived=false&size=1")
        .then()
        .body("cars.carId", contains(used))
        .body("$", not(hasKey("nextAfter")));
  }

  @Test
  void theOthersHearOnlyAboutARealChange() {
    final String car = addedCar("anna", "click-0001");

    change(member("anna"), car, Map.of("name", "Family car", "plate", " test 001 "))
        .statusCode(200);
    assertThat(database.events(car)).containsExactly("CarAdded");

    change(member("anna"), car, FULL).statusCode(200);
    change(member("anna"), car, FULL).statusCode(200);
    assertThat(database.events(car)).containsExactly("CarAdded", "CarChanged");
    assertThat(JsonPath.from(database.payloads(car).getLast()).getMap("$"))
        .isEqualTo(Map.of("carId", car, "ownerId", "anna"));
  }

  @Test
  void tenEqualChangesAtTheSameMomentAreOneEvent() throws InterruptedException {
    final String car = addedCar("anna", "click-0001");
    final CountDownLatch start = new CountDownLatch(1);
    try (ExecutorService people = Executors.newFixedThreadPool(10)) {
      final List<CompletableFuture<Void>> clicks =
          IntStream.range(0, 10)
              .mapToObj(
                  _ ->
                      CompletableFuture.runAsync(
                          () -> {
                            await(start);
                            change(member("anna"), car, FULL).statusCode(200);
                          },
                          people))
              .toList();
      start.countDown();
      clicks.forEach(CompletableFuture::join);
    }
    assertThat(database.events(car)).containsExactly("CarAdded", "CarChanged");
  }

  @Test
  void theKeyOfACarThatWasChangedSinceMakesNoSecondCar() {
    final String car = addedCar("anna", "click-0001");
    change(member("anna"), car, FULL).statusCode(200);

    add(member("anna"), "click-0001", "Family car", "TEST 001")
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));
    assertThat(database.count("t_car")).isEqualTo(1);
  }

  @ParameterizedTest
  @ValueSource(ints = {1900, 2027})
  void theFirstAndTheNextYearAreAccepted(final int year) {
    final Map<String, Object> car = Map.of("name", "Old van", "year", year);

    final String id =
        add(member("anna"), "click-0001", car)
            .statusCode(201)
            .body("year", is(year))
            .extract()
            .path("carId");
    change(member("anna"), id, Map.of("name", "Family car", "year", year))
        .statusCode(200)
        .body("year", is(year));
  }

  @ParameterizedTest
  @ValueSource(ints = {1899, 2028})
  void aYearBeforeOrAfterThemIsRefused(final int year) {
    aWrongFieldIsRefused("year", year);
  }

  @Test
  void theLatestYearMovesWithTheClock() {
    stopTheClockAt(NEW_YEARS_EVE.plusSeconds(1));

    add(member("anna"), "click-0001", Map.of("name", "Old van", "year", 2028)).statusCode(201);
    add(member("anna"), "click-0002", Map.of("name", "Old van", "year", 2029)).statusCode(400);
  }

  @Test
  void aFuelNobodyKnowsIsRefused() {
    aWrongFieldIsRefused("fuel", "WATER");
  }

  @ParameterizedTest
  @ValueSource(strings = {"makeKey", "make", "modelKey", "model"})
  void makeAndModelHaveAtMostFortyCharactersInOneLine(final String field) {
    add(member("anna"), "click-0001", Map.of("name", "Old van", field, "m".repeat(40)))
        .statusCode(422);
    assertThat(database.count("t_car")).isZero();

    aWrongFieldIsRefused(field, "m".repeat(41));
    database.clean();
    aWrongFieldIsRefused(field, "To\nyota");
  }

  private static Map<String, Object> van(final String... keysAndValues) {
    final Map<String, Object> details = new HashMap<>(Map.of("name", "Old van"));
    for (int i = 0; i < keysAndValues.length; i += 2) {
      details.put(keysAndValues[i], keysAndValues[i + 1]);
    }
    return details;
  }

  @Test
  void aCarIsAddedAndChangedWithTheKeysOfTheLists() {
    final var a3 = Map.of("makeKey", "audi", "make", "Audi", "modelKey", "a3", "model", "A3");

    final var added =
        add(member("anna"), "click-0001", van("makeKey", "audi", "modelKey", "a3")).statusCode(201);
    assertThat(makeAndModel(added)).isEqualTo(a3);

    final String car = addedCar("anna", "click-0002");
    final var changed =
        change(member("anna"), car, van("makeKey", "audi", "modelKey", "a3")).statusCode(200);
    assertThat(makeAndModel(changed)).isEqualTo(a3);
    assertThat(makeAndModel(open(member("anna"), car))).isEqualTo(a3);
    // The version before the keys reads only these
    assertThat(database.cars()).allSatisfy(row -> assertThat(row).containsAllEntriesOf(A3_ROW));
  }

  @Test
  void besideAKeyTheTextIsNotLookedAt() {
    final var typed = van("makeKey", "audi", "make", "Toyotta", "modelKey", "a3", "model", "Golf");

    assertThat(makeAndModel(add(member("anna"), "click-0001", typed).statusCode(201)))
        .isEqualTo(Map.of("makeKey", "audi", "make", "Audi", "modelKey", "a3", "model", "A3"));
  }

  @ParameterizedTest
  @CsvSource({
    "skoda, OCTAVIA, skoda, Škoda, octavia, Octavia",
    "Шкода, октавия, skoda, Škoda, octavia, Octavia",
    "mercedes benz, c klasse, mercedes-benz, Mercedes-Benz, c-class, C-Class"
  })
  void aTypedNameIsSavedAsTheListWritesIt(
      final String typedMake,
      final String typedModel,
      final String makeKey,
      final String make,
      final String modelKey,
      final String model) {
    assertThat(
            makeAndModel(
                add(member("anna"), "click-0001", van("make", typedMake, "model", typedModel))
                    .statusCode(201)))
        .isEqualTo(Map.of("makeKey", makeKey, "make", make, "modelKey", modelKey, "model", model));
  }

  @Test
  void aShortNameOfAMakeIsEnoughAlsoWithoutAModel() {
    assertThat(makeAndModel(add(member("anna"), "click-0001", van("make", "vw")).statusCode(201)))
        .isEqualTo(Map.of("makeKey", "volkswagen", "make", "Volkswagen"));
  }

  @Test
  void aMakeThatIsNotInTheListIsRefused() {
    isRefusedByTheLists(van("makeKey", "no-such-make"), "MAKE_NOT_IN_LIST");
    isRefusedByTheLists(van("makeKey", "no-such-make", "make", "Audi"), "MAKE_NOT_IN_LIST");
    isRefusedByTheLists(van("make", "Toyotta"), "MAKE_NOT_IN_LIST");
    isRefusedByTheLists(van("make", "Toyotta", "model", "Corolla"), "MAKE_NOT_IN_LIST");
  }

  @Test
  void aModelThatIsNotOneOfTheMakeIsRefused() {
    isRefusedByTheLists(van("makeKey", "audi", "modelKey", "golf"), "MODEL_NOT_OF_MAKE");
    isRefusedByTheLists(van("make", "Audi", "model", "Golf"), "MODEL_NOT_OF_MAKE");
    isRefusedByTheLists(van("modelKey", "golf"), "MODEL_NOT_OF_MAKE");
    isRefusedByTheLists(van("model", "Golf"), "MODEL_NOT_OF_MAKE");
  }

  @Test
  void theSharedCarsAreInTheListBetweenTheOwnOnes() {
    final String first = addedCar("ben", "click-0001");
    final String shared = addedCar("anna", "click-0001");
    final String notShared = addedCar("anna", "click-0002");
    final String last = addedCar("ben", "click-0002");
    shared("anna", shared, "ben", "ADD");

    list(member("ben"))
        .body("cars.carId", contains(last, shared, first))
        .body("cars.access", contains("OWNER", "ADD", "OWNER"))
        .body("$", not(hasKey("nextAfter")));
    assertThat(onPagesOfOne("ben")).containsExactly(last, shared, first);
    list(member("anna"))
        .body("cars.carId", contains(notShared, shared))
        .body("cars.access", contains("OWNER", "OWNER"));
  }

  /** What each page of one car shows, until no other follows. */
  private static List<String> onPagesOfOne(final String person) {
    final List<String> shown = new ArrayList<>();
    Number after = null;
    do {
      final JsonPath page =
          member(person)
              .get(CARS + "?size=1" + (after == null ? "" : "&after=" + after))
              .then()
              .statusCode(200)
              .extract()
              .jsonPath();
      assertThat(page.getList("cars")).hasSize(1);
      shown.add(page.getString("cars[0].carId"));
      after = page.get("nextAfter");
    } while (after != null && shown.size() < 10);
    return shown;
  }

  @Test
  void anArchivedSharedCarIsOnlyInTheArchivedList() {
    final String car = addedCar("anna", "click-0001");
    shared("anna", car, "ben", "READ");
    archive(member("anna"), car).statusCode(200);

    list(member("ben")).body("cars", empty());
    listArchived(member("ben"))
        .body("cars.carId", contains(car))
        .body("cars.access", contains("READ"));
    // It is not said that it is archived: they may not change it anyway
    change(member("ben"), car, FULL).statusCode(403).body("code", is("CAR_NOT_YOURS"));

    restore(member("anna"), car).statusCode(204);

    list(member("ben")).body("cars.carId", contains(car));
    listArchived(member("ben")).body("cars", empty());
  }

  @Test
  void aHundredCarsOfWhichHalfAreSharedNeedOneQuery() {
    database.insertOwnAndSharedCars("ben", 50);

    final var found = new AtomicReference<ReadableCarPageDO>();
    final var work = database.watch(() -> found.set(cars.list("ben", false, null, 100)));

    assertThat(work.queries()).isEqualTo(1);
    assertThat(found.get().cars())
        .hasSize(100)
        .filteredOn(car -> car.right() == CarRight.READ)
        .hasSize(50);
    // With the answer comes one query for the ids of the pictures, as for a page of own cars
    final var answer =
        database.watch(
            () -> member("ben").get(CARS + "?size=100").then().body("cars", hasSize(100)));
    assertThat(answer.statements()).filteredOn(sql -> sql.contains("t_car_photo")).hasSize(1);
    assertThat(answer.queries()).isEqualTo(2);
  }

  /** By adding and by changing. */
  private void isRefusedByTheLists(final Map<String, Object> wrong, final String code) {
    database.clean();
    final String car = addedCar("anna", "click-0001");
    final List<Map<String, Object>> before = database.cars();

    for (final var answer :
        List.of(add(member("anna"), "click-0002", wrong), change(member("anna"), car, wrong))) {
      answer.statusCode(422).body("code", is(code));
    }

    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.count("t_outbox")).isEqualTo(1);
  }

  @Test
  void makeAndModelMayBeLeftOutAndThenBecomeEmpty() {
    final String car =
        add(member("anna"), "click-0001", van("makeKey", "audi", "modelKey", "a3"))
            .extract()
            .path("carId");

    assertThat(makeAndModel(change(member("anna"), car, van()).statusCode(200))).isEmpty();
    assertThat(makeAndModel(open(member("anna"), car))).isEmpty();
    assertThat(makeAndModel(add(member("anna"), "click-0002", van()).statusCode(201))).isEmpty();
  }

  private UUID typedCar(final String make, final String model) {
    final UUID car = UUID.randomUUID();
    database.insertCarWithTypedMake(car, "anna", make, model);
    return car;
  }

  @Test
  void anOldCarThatIsFoundInTheListsIsAnsweredWithItsKeysAndNothingIsWritten() {
    final UUID car = typedCar("toyota", "Corolla");
    final List<Map<String, Object>> before = database.cars();
    final var corolla =
        Map.of("makeKey", "toyota", "make", "Toyota", "modelKey", "corolla", "model", "Corolla");

    final var answer = open(member("anna"), car);
    assertThat(makeAndModel(answer)).isEqualTo(corolla);
    final Map<String, Object> inTheList = list(member("anna")).extract().path("cars[0]");
    assertThat(inTheList).isEqualTo(answer.extract().<Map<String, Object>>path("$"));

    change(member("anna"), car, detailsIn(answer)).statusCode(200);
    change(member("anna"), car, van("plate", "TEST 002", "make", "toyota", "model", "Corolla"))
        .statusCode(200);

    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.count("t_outbox")).isZero();
    assertThat(makeAndModel(archive(member("anna"), car))).isEqualTo(corolla);
    assertThat(makeAndModel(archive(member("anna"), car))).isEqualTo(corolla);
    assertThat(database.cars().getFirst()).containsEntry("make", "toyota");
  }

  @Test
  void anOldMakeThatIsNotInTheListStaysUntilItsOwnerReplacesIt() {
    final UUID car = typedCar("Toyotta", null);
    assertThat(makeAndModel(open(member("anna"), car))).isEqualTo(Map.of("make", "Toyotta"));

    final var changed =
        change(member("anna"), car, van("plate", "TEST 003", "make", "Toyotta")).statusCode(200);
    changed.body("plate", is("TEST 003"));
    assertThat(makeAndModel(changed)).isEqualTo(Map.of("make", "Toyotta"));
    isNotAccepted(car, van("make", "Toyottta"), "MAKE_NOT_IN_LIST");
    isNotAccepted(car, van("make", "toyotta"), "MAKE_NOT_IN_LIST");

    change(member("anna"), car, van("makeKey", "toyota")).statusCode(200);
    isNotAccepted(car, van("make", "Toyotta"), "MAKE_NOT_IN_LIST");
  }

  @Test
  void anOldTextThatWasEmptiedDoesNotComeBack() {
    final UUID car = typedCar("Toyotta", "Corola");
    change(member("anna"), car, van("make", "Toyotta", "model", "Corola")).statusCode(200);

    change(member("anna"), car, van()).statusCode(200);

    isNotAccepted(car, van("make", "Toyotta"), "MAKE_NOT_IN_LIST");
  }

  @Test
  void anOldModelThatIsNotInTheListStaysOnlyWithTheSameMake() {
    final UUID car = typedCar("vw", "Golf of my aunt");
    final var shown =
        Map.of("makeKey", "volkswagen", "make", "Volkswagen", "model", "Golf of my aunt");
    assertThat(makeAndModel(open(member("anna"), car))).isEqualTo(shown);

    // The same make, however it is said
    for (final String[] make :
        new String[][] {{"make", "vw"}, {"make", "Volkswagen"}, {"makeKey", "volkswagen"}}) {
      final var same = van(make[0], make[1], "model", "Golf of my aunt", "plate", make[1]);
      assertThat(makeAndModel(change(member("anna"), car, same).statusCode(200))).isEqualTo(shown);
    }

    isNotAccepted(car, van("make", "Audi", "model", "Golf of my aunt"), "MODEL_NOT_OF_MAKE");
    isNotAccepted(car, van("model", "Golf of my aunt"), "MODEL_NOT_OF_MAKE");
    isNotAccepted(car, van("make", "vw", "model", "Golf of my uncle"), "MODEL_NOT_OF_MAKE");
  }

  private void isNotAccepted(final UUID car, final Map<String, Object> wrong, final String code) {
    final List<Map<String, Object>> before = database.cars();
    final int events = database.count("t_outbox");

    change(member("anna"), car, wrong).statusCode(422).body("code", is(code));

    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.count("t_outbox")).isEqualTo(events);
  }

  @Test
  void aModelThatComesIntoTheListLaterIsFoundForAnOldCar() {
    final UUID car = typedCar("toyota", "Example");
    assertThat(makeAndModel(open(member("anna"), car))).doesNotContainKey("modelKey");

    database.whileThereIsAModel(
        "toyota",
        "example",
        "EXAMPLE",
        () ->
            assertThat(makeAndModel(open(member("anna"), car)))
                .containsEntry("modelKey", "example")
                .containsEntry("model", "EXAMPLE"));
  }

  @Test
  void aCorrectedNameIsShownForTheCarsThatHaveItsKey() {
    final String car =
        add(member("anna"), "click-0001", van("makeKey", "audi")).extract().path("carId");

    database.whileTheMakeIsCalled(
        "audi",
        "Example",
        () ->
            assertThat(makeAndModel(open(member("anna"), car)))
                .isEqualTo(Map.of("makeKey", "audi", "make", "Example")));
  }

  /** The second step is the one of the playbook car-list. */
  @Test
  void aCarKeepsItsModelWhenAnotherOneGetsTheOldName() {
    final String car =
        add(member("anna"), "click-0001", van("makeKey", "toyota", "modelKey", "corolla"))
            .extract()
            .path("carId");

    database.whileTheModelIsCalled(
        "toyota",
        "corolla",
        "New",
        () ->
            database.whileThereIsAModel(
                "toyota",
                "example",
                "Corolla",
                () -> {
                  assertThat(makeAndModel(open(member("anna"), car)))
                      .containsEntry("modelKey", "example");

                  database.writeTheNewNameIntoCars("toyota", "corolla", "Corolla", "New");

                  assertThat(makeAndModel(open(member("anna"), car)))
                      .containsEntry("modelKey", "corolla")
                      .containsEntry("model", "New");
                }));
  }

  /** During a deploy it still runs, and it leaves the keys as they were. */
  @Test
  void whatTheVersionBeforeTheKeysWroteIsNotHiddenByOldKeys() {
    final String car =
        add(member("anna"), "click-0001", van("makeKey", "audi", "modelKey", "a3"))
            .extract()
            .path("carId");

    database.typeOver(UUID.fromString(car), "Toyota", "Corolla");
    assertThat(makeAndModel(open(member("anna"), car)))
        .containsEntry("makeKey", "toyota")
        .containsEntry("modelKey", "corolla");

    database.typeOver(UUID.fromString(car), null, null);
    assertThat(makeAndModel(open(member("anna"), car))).isEmpty();
  }

  @Test
  void aRepeatedClickIsRecognisedByNameAndByKey() {
    final String first =
        add(member("anna"), "click-0001", van("make", "skoda", "model", "OCTAVIA"))
            .statusCode(201)
            .extract()
            .path("carId");

    add(member("anna"), "click-0001", van("makeKey", "skoda", "modelKey", "octavia"))
        .statusCode(201)
        .body("carId", is(first));

    assertThat(database.count("t_car")).isEqualTo(1);
    assertThat(database.count("t_outbox")).isEqualTo(1);
  }

  @Test
  void aForeignOrArchivedCarIsNamedBeforeAWrongMake() {
    final String car = addedCar("anna", "click-0001");
    change(member("boris"), car, van("make", "Toyotta"))
        .statusCode(404)
        .body("code", is("CAR_NOT_FOUND"));

    archive(member("anna"), car).statusCode(200);

    change(member("anna"), car, van("make", "Toyotta"))
        .statusCode(409)
        .body("code", is("CAR_ARCHIVED"));
    change(member("boris"), car, van("make", "Toyotta")).statusCode(404);
  }

  /** Otherwise a list of a hundred cars would be slow. */
  @Test
  void theListsAreAskedOnceForAWholePage() {
    for (int i = 0; i < 20; i++) {
      typedCar(i % 2 == 0 ? "toyota" : "skoda", i % 2 == 0 ? "Corolla" : "Octavia");
    }

    final var work = database.watch(() -> list(member("anna")).body("cars.modelKey", hasSize(20)));

    // The cars, their makes, their models, and the ids of their pictures
    assertThat(work.queries()).isEqualTo(4);
  }

  /** By adding and by changing. */
  private void aWrongFieldIsRefused(final String field, final Object value) {
    final String car = addedCar("anna", "click-0001");
    final List<Map<String, Object>> before = database.cars();
    final Map<String, Object> wrong = Map.of("name", "Old van", field, value);

    for (final var answer :
        List.of(add(member("anna"), "click-0002", wrong), change(member("anna"), car, wrong))) {
      answer
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", contains(field));
    }
    assertThat(database.cars()).isEqualTo(before);
    assertThat(database.events(car)).containsExactly("CarAdded");
  }

  @TestFactory
  Stream<DynamicTest> everyBrokenCarOfTheGeneratorIsRefused() {
    return TestData.random().brokenCars().stream()
        .map(broken -> dynamicTest(broken.mistake(), () -> isRefusedForOneMistake(broken.car())));
  }

  private void isRefusedForOneMistake(final NewCar car) {
    add(member("anna"), car)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors", hasSize(1));
    assertThat(database.count("t_car")).isZero();
  }

  /** Otherwise the broken ones could be refused for something that all cars have. */
  @Test
  void theOtherCarsOfTheGeneratorAreAccepted() {
    for (final NewCar car : TestData.random().cars(50, 1)) {
      add(member("anna"), car)
          .statusCode(201)
          .body("name", is(car.name()))
          .body("make", is(car.make()))
          .body("model", is(car.model()))
          .body("$", car.make() == null ? not(hasKey("makeKey")) : hasKey("makeKey"))
          .body("$", car.model() == null ? not(hasKey("modelKey")) : hasKey("modelKey"));
    }
    assertThat(database.count("t_car")).isEqualTo(50);
  }

  @Test
  void aChangeWithoutANameIsRefused() {
    final String car = addedCar("anna", "click-0001");

    change(member("anna"), car, Map.of("make", "Toyota"))
        .statusCode(400)
        .body("errors.field", contains("name"));
    open(member("anna"), car).body("name", is("Family car"));
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    given().get(CARS).then().statusCode(401);
    add(given(), "click-0001", "Family car", null).statusCode(401);
    final String car = addedCar("anna", "click-0001");
    open(given(), car).statusCode(401);
    change(given(), car, FULL).statusCode(401);
    archive(given(), car).statusCode(401);
    restore(given(), car).statusCode(401);
  }

  @Test
  void aTokenForAnotherSystemIsNotEnough() {
    final String token = TestIdentity.tokenFor("other-system", "anna", "member");

    given().auth().oauth2(token).get(CARS).then().statusCode(401);
  }

  @Test
  void anUnreadableBodyIsTheFaultOfTheCaller() {
    member("anna")
        .contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0001")
        .body("{\"name\":")
        .post(CARS)
        .then()
        .statusCode(400);
  }

  @Test
  void theServiceSaysThatItIsReady() {
    given().get("/health/ready").then().statusCode(200).body("status", is("UP"));
    given().get("/health/live").then().statusCode(200).body("status", is("UP"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasCars(final String role) {
    final String token = TestIdentity.token("eve", role);
    final UUID car = UUID.randomUUID();

    given().auth().oauth2(token).get(CARS).then().statusCode(403);
    add(given().auth().oauth2(token), "click-0001", "Family car", null).statusCode(403);
    open(given().auth().oauth2(token), car).statusCode(403);
    change(given().auth().oauth2(token), car, FULL).statusCode(403);
    archive(given().auth().oauth2(token), car).statusCode(403);
    restore(given().auth().oauth2(token), car).statusCode(403);
    assertThat(database.count("t_car")).isZero();
  }
}
