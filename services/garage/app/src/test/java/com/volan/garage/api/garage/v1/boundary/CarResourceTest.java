package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.CARS;
import static com.volan.garage.testing.CarSteps.add;
import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.list;
import static com.volan.garage.testing.CarSteps.member;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CatalogStandIn;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(CatalogStandIn.class)
class CarResourceTest {

  @Inject Database database;

  @BeforeEach
  void startFresh() {
    database.clean();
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
  void bothPathsAreClosedWithoutAToken() {
    given().get(CARS).then().statusCode(401);
    add(given(), "click-0001", "Family car", null).statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasCars(final String role) {
    final String token = TestIdentity.token("eve", role);

    given().auth().oauth2(token).get(CARS).then().statusCode(403);
    add(given().auth().oauth2(token), "click-0001", "Family car", null).statusCode(403);
    assertThat(database.count("t_car")).isZero();
  }
}
