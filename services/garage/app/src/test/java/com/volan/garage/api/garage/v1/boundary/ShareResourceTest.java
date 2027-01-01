package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.open;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.ShareSteps.SHARED_CARS;
import static com.volan.garage.testing.ShareSteps.change;
import static com.volan.garage.testing.ShareSteps.details;
import static com.volan.garage.testing.ShareSteps.end;
import static com.volan.garage.testing.ShareSteps.leave;
import static com.volan.garage.testing.ShareSteps.list;
import static com.volan.garage.testing.ShareSteps.made;
import static com.volan.garage.testing.ShareSteps.path;
import static com.volan.garage.testing.ShareSteps.share;
import static com.volan.garage.testing.ShareSteps.takeOver;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.matchesPattern;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import com.volan.garage.testing.ShareSteps.Made;
import com.volan.garage.utils.Sha256;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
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
import java.util.function.Supplier;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class ShareResourceTest {

  private static final Instant MORNING = Instant.parse("2026-12-31T06:00:00Z");
  private static final Duration SEVEN_DAYS = Duration.ofDays(7);

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    later(Duration.ZERO);
    car = addedCar("anna", "click-0001");
  }

  /** The clock stands still at this time after the morning. */
  private static void later(final Duration time) {
    QuarkusMock.installMockForType(Clock.fixed(MORNING.plus(time), ZoneOffset.UTC), Clock.class);
  }

  @Test
  void theOwnerSeesWhoTookTheCarOverWithTheNameTheRightAndSinceWhen() {
    final var answer =
        share(member("anna"), car, "click-0001", details("Ben from work", "ADD"))
            .statusCode(201)
            .body("code", matchesPattern("[A-Za-z0-9_-]{43}"))
            .body("share.name", is("Ben from work"))
            .body("share.right", is("ADD"))
            .body("share.codeValidUntil", is("2027-01-07T06:00:00Z"));
    final String shareId = answer.extract().path("share.shareId");
    answer.header("Location", endsWith(path(car) + "/" + shareId));
    assertThat(shares())
        .containsExactly(
            Map.of(
                "shareId", shareId,
                "name", "Ben from work",
                "right", "ADD",
                "codeValidUntil", "2027-01-07T06:00:00Z"));

    later(Duration.ofHours(1));
    takeOver(member("ben"), answer.extract().path("code"))
        .statusCode(201)
        .header("Location", endsWith(SHARED_CARS + "/" + car))
        .body("$", is(Map.of("carId", car)));

    // It is there for longer than a code works
    later(SEVEN_DAYS.multipliedBy(5));
    assertThat(shares())
        .containsExactly(
            Map.of(
                "shareId", shareId,
                "name", "Ben from work",
                "right", "ADD",
                "sharedSince", "2026-12-31T07:00:00Z"));
  }

  @Test
  void aCodeThatDoesNotWorkNeverSaysWhy() {
    final Made used = made("anna", car, "Ben");
    takeOver(member("ben"), used.code()).statusCode(201);
    final Made ended = made("anna", car, "Dora");
    takeOver(member("dora"), ended.code()).statusCode(201);
    end(member("anna"), car, ended.shareId()).statusCode(204);
    final Made takenBack = made("anna", car, "Carl");
    end(member("anna"), car, takenBack.shareId()).statusCode(204);
    final Made old = made("anna", car, "Eve");
    later(SEVEN_DAYS);

    final Map<String, Object> unknown = refusal("anything");
    assertThat(unknown).containsEntry("code", "SHARE_CODE_NOT_FOUND").containsEntry("status", 404);
    assertThat(refusal(used.code())).isEqualTo(unknown);
    assertThat(refusal(ended.code())).isEqualTo(unknown);
    assertThat(refusal(takenBack.code())).isEqualTo(unknown);
    assertThat(refusal(old.code())).isEqualTo(unknown);
    // Nor does it tell the owner, or whoever has the car
    assertThat(refusal("anna", used.code())).isEqualTo(unknown);
    assertThat(refusal("ben", used.code())).isEqualTo(unknown);
  }

  private static Map<String, Object> refusal(final String code) {
    return refusal("frank", code);
  }

  /** The whole answer without the number of the request. */
  private static Map<String, Object> refusal(final String person, final String code) {
    final Map<String, Object> body =
        new HashMap<>(
            takeOver(member(person), code).statusCode(404).extract().<Map<String, Object>>path(""));
    assertThat(body.remove("requestId")).isNotNull();
    return body;
  }

  @Test
  void aCodeWorksUntilTheSeventhDayIsOver() {
    final String code = made("anna", car, "Ben").code();
    later(Duration.ofDays(6).plusHours(23));
    takeOver(member("ben"), code).statusCode(201);
  }

  @Test
  void ofTwoPeopleAtTheSameMomentOneGetsTheCar() {
    for (int round = 1; round <= 5; round++) {
      final String code = made("anna", car, "Somebody").code();
      final int number = round;
      final List<Integer> answers =
          atOnce(i -> status(takeOver(member("person-" + number + "-" + i), code)));

      assertThat(answers).containsExactlyInAnyOrder(201, 404);
      assertThat(database.shares()).hasSize(round).allMatch(row -> row.get("person_id") != null);
    }
  }

  @Test
  void twoCodesAtTheSameMomentGiveOnePersonTheCarOnce() {
    final List<Made> codes = List.of(made("anna", car, "Ben"), made("anna", car, "Ben again"));
    final List<Integer> answers = atOnce(i -> status(takeOver(member("ben"), codes.get(i).code())));

    assertThat(answers).containsExactlyInAnyOrder(201, 409);
    assertThat(database.shares()).filteredOn(row -> row.get("person_id") != null).hasSize(1);
  }

  @Test
  void takingOverAndTakingBackAtTheSameMomentEndWithoutAPersonWhoHasTheCar() {
    for (int round = 1; round <= 5; round++) {
      final Made made = made("anna", car, "Ben");
      final List<Integer> answers =
          atOnce(
              i ->
                  i == 0
                      ? status(takeOver(member("ben"), made.code()))
                      : status(end(member("anna"), car, made.shareId())));
      assertThat(answers.get(0)).isIn(201, 404);
      assertThat(answers.get(1)).isEqualTo(204);
      assertThat(shares()).isEmpty();
    }
  }

  private static int status(final ValidatableResponse answer) {
    return answer.extract().statusCode();
  }

  /** Two calls that begin together, and what each came to. */
  private static List<Integer> atOnce(final IntFunction<Integer> call) {
    final CyclicBarrier start = new CyclicBarrier(2);
    try (ExecutorService people = Executors.newFixedThreadPool(2)) {
      final List<CompletableFuture<Integer>> calls =
          IntStream.range(0, 2)
              .mapToObj(
                  i ->
                      CompletableFuture.supplyAsync(
                          () -> {
                            await(start);
                            return call.apply(i);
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
  void whoHasTheCarAlreadyLeavesTheCodeForAnother() {
    takeOver(member("ben"), made("anna", car, "Ben").code()).statusCode(201);
    final String code = made("anna", car, "Carl").code();
    final var before = database.shares();

    takeOver(member("anna"), code).statusCode(409).body("code", is("CAR_IS_YOURS"));
    takeOver(member("ben"), code).statusCode(409).body("code", is("ALREADY_SHARED"));
    assertThat(database.shares()).isEqualTo(before);

    takeOver(member("carl"), code).statusCode(201);
  }

  @Test
  void onlyTheOwnerDecidesAboutTheSharings() {
    final Made hers = made("anna", car, "Ben");
    takeOver(member("ben"), hers.code()).statusCode(201);
    final Made waiting = made("anna", car, "Carl");
    final String strangersCar = addedCar("stranger", "click-0001");
    final var before = database.shares();

    for (final String person : List.of("stranger", "ben")) {
      refusedAsNoCar(list(member(person), car));
      refusedAsNoCar(share(member(person), car, "click-0009", details("Eve", "ADD")));
      for (final Made made : List.of(hers, waiting)) {
        refusedAsNoCar(change(member(person), car, made.shareId(), details("Eve", "ADD")));
        refusedAsNoCar(end(member(person), car, made.shareId()));
      }
    }
    refusedAsNoCar(leave(member("stranger"), car));
    refusedAsNoCar(leave(member("anna"), car));
    // Nor by way of a car of their own
    change(member("stranger"), strangersCar, hers.shareId(), details("Eve", "ADD"))
        .statusCode(404)
        .body("code", is("SHARE_NOT_FOUND"));
    end(member("stranger"), strangersCar, hers.shareId()).statusCode(204);
    end(member("stranger"), strangersCar, waiting.shareId()).statusCode(204);

    assertThat(database.shares()).isEqualTo(before);
  }

  private static void refusedAsNoCar(final ValidatableResponse answer) {
    answer.statusCode(404).body("code", is("CAR_NOT_FOUND"));
  }

  @Test
  void aSharedCarIsOpenFromTakingItOverUntilTheEnd() {
    final Made made = made("anna", car, "Ben");
    refusedAsNoCar(open(member("ben"), car));

    takeOver(member("ben"), made.code()).statusCode(201);
    open(member("ben"), car).statusCode(200).body("carId", is(car));

    end(member("anna"), car, made.shareId()).statusCode(204);
    refusedAsNoCar(open(member("ben"), car));
  }

  @Test
  void aSharingThatEndedCanBeginAgainWithANewCode() {
    final Made first = made("anna", car, "Ben");
    takeOver(member("ben"), first.code()).statusCode(201);

    later(Duration.ofHours(1));
    end(member("anna"), car, first.shareId()).statusCode(204);
    assertThat(shares()).isEmpty();
    final var ended = database.shares();
    later(Duration.ofHours(2));
    end(member("anna"), car, first.shareId()).statusCode(204);
    assertThat(database.shares()).as("the first end stays").isEqualTo(ended);
    refusedAsNoCar(leave(member("ben"), car));

    final Made second = made("anna", car, "Ben once more");
    takeOver(member("ben"), second.code()).statusCode(201);
    assertThat(shares())
        .extracting("shareId", "name")
        .containsExactly(tuple(second.shareId(), "Ben once more"));
  }

  @Test
  void whoeverHasACarLeavesItAndTheOthersKeepIt() {
    takeOver(member("ben"), made("anna", car, "Ben").code()).statusCode(201);
    takeOver(member("carl"), made("anna", car, "Carl").code()).statusCode(201);

    leave(member("ben"), car).statusCode(204);

    assertThat(shares()).extracting("name").containsExactly("Carl");
    refusedAsNoCar(leave(member("ben"), car));
    takeOver(member("ben"), made("anna", car, "Ben").code()).statusCode(201);
  }

  @Test
  void nameAndRightAreChangedBeforeAndAfterSomebodyTookTheCarOver() {
    final Made made = made("anna", car, "Bne");
    change(member("anna"), car, made.shareId(), details("Ben", "ADD"))
        .statusCode(200)
        .body("name", is("Ben"))
        .body("right", is("ADD"));
    takeOver(member("ben"), made.code()).statusCode(201);
    change(member("anna"), car, made.shareId(), details("Benjamin", "READ"))
        .statusCode(200)
        .body("shareId", is(made.shareId()))
        .body("sharedSince", is("2026-12-31T06:00:00Z"));
    assertThat(shares()).extracting("name", "right").containsExactly(tuple("Benjamin", "READ"));

    final Made old = made("anna", car, "Carl");
    later(SEVEN_DAYS);
    end(member("anna"), car, made.shareId()).statusCode(204);
    final var before = database.shares();
    for (final Object gone : List.of(made.shareId(), old.shareId(), UUID.randomUUID())) {
      change(member("anna"), car, gone, details("Eve", "ADD"))
          .statusCode(404)
          .body("code", is("SHARE_NOT_FOUND"));
    }
    assertThat(database.shares()).isEqualTo(before);
  }

  @Test
  void anArchivedCarIsNotSharedAnewButEveryEndWorks() {
    final Made bens = made("anna", car, "Ben");
    takeOver(member("ben"), bens.code()).statusCode(201);
    final Made carls = made("anna", car, "Carl");
    takeOver(member("carl"), carls.code()).statusCode(201);
    final Made doras = made("anna", car, "Dora");
    final Made waiting = made("anna", car, "Eve");
    archive(member("anna"), car).statusCode(200);

    share(member("anna"), car, "click-0009", details("Frank", "READ"))
        .statusCode(409)
        .body("code", is("CAR_ARCHIVED"));
    change(member("anna"), car, bens.shareId(), details("Frank", "ADD"))
        .statusCode(409)
        .body("code", is("CAR_ARCHIVED"));
    assertThat(shares()).extracting("name").containsExactlyInAnyOrder("Ben", "Carl", "Dora", "Eve");

    takeOver(member("dora"), doras.code()).statusCode(201);
    end(member("anna"), car, bens.shareId()).statusCode(204);
    end(member("anna"), car, waiting.shareId()).statusCode(204);
    leave(member("carl"), car).statusCode(204);
    assertThat(shares()).extracting("name").containsExactly("Dora");

    restore(member("anna"), car).statusCode(204);
    takeOver(member("eve"), waiting.code()).statusCode(404);
  }

  @Test
  void aRepeatedClickMakesNoSecondCode() {
    share(member("anna"), car, "click-0001", details("Ben", "READ")).statusCode(201);
    for (final String name : List.of("Ben", "Carl")) {
      share(member("anna"), car, "click-0001", details(name, "READ"))
          .statusCode(409)
          .body("code", is("IDEMPOTENCY_KEY_REUSED"));
    }
    assertThat(shares()).extracting("name").containsExactly("Ben");

    // The same key for another car is another click
    final String second = addedCar("anna", "click-0002");
    share(member("anna"), second, "click-0001", details("Ben", "READ")).statusCode(201);
  }

  @Test
  void aCarHasAtMostTenCodesAndPeople() {
    takeOver(member("ben"), made("anna", car, "Ben").code()).statusCode(201);
    later(Duration.ofDays(1));
    for (int i = 1; i <= 8; i++) {
      made("anna", car, "Person " + i);
    }
    final List<Integer> answers =
        atOnce(
            i -> status(share(member("anna"), car, "click-at-once-" + i, details("Both", "ADD"))));
    assertThat(answers).containsExactlyInAnyOrder(201, 409);
    list(member("anna"), car).body("shares", hasSize(10)).body("shares[0].name", is("Ben"));
    share(member("anna"), car, "click-0009", details("Eve", "READ"))
        .statusCode(409)
        .body("code", is("TOO_MANY_SHARES"));

    // What ran out does not count, and is deleted with the next code
    later(SEVEN_DAYS.plusDays(1));
    assertThat(shares()).extracting("name").containsExactly("Ben");
    assertThat(database.shares()).hasSize(10);
    made("anna", car, "Eve");
    assertThat(database.shares())
        .extracting(row -> row.get("name"))
        .containsExactlyInAnyOrder("Ben", "Eve");
  }

  @Test
  void nothingIsKeptOfACodeThatWasTakenBack() {
    final Made made = made("anna", car, "Ben");
    end(member("anna"), car, made.shareId()).statusCode(204);

    assertThat(database.shares()).isEmpty();
  }

  @Test
  void theTableHoldsOnlyTheHashOfTheCode() {
    final Made made = made("anna", car, "Ben");

    assertThat(database.shares()).hasSize(1);
    assertThat(database.shares().getFirst()).containsEntry("code_hash", Sha256.of(made.code()));
    assertThat(database.shares().toString()).doesNotContain(made.code());
  }

  @Test
  void neitherCodeNorNameIsInTheLogAlsoNotAfterAFault() {
    final String name = "Made-up Mum";
    try (LogLines log = new LogLines()) {
      final Made made = made("anna", car, name);
      change(member("anna"), car, made.shareId(), details(name + "!", "ADD")).statusCode(200);
      share(member("anna"), car, "click-0001", details(name + "\n", "ADD")).statusCode(400);
      takeOver(member("anna"), made.code()).statusCode(409);
      takeOver(member("ben"), made.code() + "x").statusCode(404);
      for (final String broken : List.of("{\"code\":{\"%s\":1}}", "{\"code\":\"%s", "%s")) {
        send(member("ben"), broken.formatted(made.code())).statusCode(400);
      }
      send(member("anna"), car, "{\"name\":\"%s\",\"right\":\"%s\"}".formatted(name, made.code()))
          .statusCode(400);
      database.whileNoShareCanBeSaved(
          () -> {
            share(member("anna"), car, "click-0002", details(name, "ADD")).statusCode(500);
            takeOver(member("ben"), made.code()).statusCode(500).body("code", is("UNEXPECTED"));
          });
      takeOver(member("ben"), made.code()).statusCode(201);
      leave(member("ben"), car).statusCode(204);

      // The fault itself was heard, with what the database said
      assertThat(log.text())
          .contains("Share " + made.shareId(), "Unexpected fault", "no_share_can_be_saved")
          .doesNotContain(name, made.code(), Sha256.of(made.code()));
    }
  }

  private static ValidatableResponse send(final RequestSpecification who, final String body) {
    return who.contentType(ContentType.JSON).body(body).post(SHARED_CARS).then();
  }

  private static ValidatableResponse send(
      final RequestSpecification who, final String carId, final String body) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", "click-0003")
        .body(body)
        .post(path(carId))
        .then();
  }

  @Test
  void whatDoesNotFitTheContractIsRefusedByName() {
    final String longest = "п".repeat(60);
    for (final String wrong : List.of("", "  ", longest + "п", "two\nlines")) {
      share(member("anna"), car, "click-0001", details(wrong, "READ"))
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", hasItem("name"));
    }
    for (final String wrong :
        List.of(
            "{\"name\":\"Ben\"}",
            "{\"name\":\"Ben\",\"right\":null}",
            "{\"name\":\"Ben\",\"right\":\"OWN\"}")) {
      send(member("anna"), car, wrong).statusCode(400).body("errors.field", contains("right"));
    }
    for (final String wrong :
        List.of(
            "{}", "{\"code\":null}", "{\"code\":\"\"}", "{\"code\":\"" + "a".repeat(101) + "\"}")) {
      send(member("ben"), wrong).statusCode(400).body("errors.field", contains("code"));
    }
    assertThat(database.shares()).isEmpty();

    made("anna", car, longest);
    assertThat(shares()).extracting("name").containsExactly(longest);
  }

  @Test
  void nothingIsToldToOtherServices() {
    final var before = database.events(car);
    final Made made = made("anna", car, "Ben");
    takeOver(member("ben"), made.code()).statusCode(201);
    end(member("anna"), car, made.shareId()).statusCode(204);

    assertThat(database.events(car)).isEqualTo(before);
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    everyPathAnswers(() -> given(), 401);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberSharesCars(final String role) {
    // With the number of the owner, so that only the role is missing
    everyPathAnswers(() -> given().auth().oauth2(TestIdentity.token("anna", role)), 403);
  }

  private void everyPathAnswers(final Supplier<RequestSpecification> who, final int status) {
    final Made made = made("anna", car, "Ben");
    final var before = database.shares();

    list(who.get(), car).statusCode(status);
    share(who.get(), car, "click-0001", details("Eve", "ADD")).statusCode(status);
    change(who.get(), car, made.shareId(), details("Eve", "ADD")).statusCode(status);
    end(who.get(), car, made.shareId()).statusCode(status);
    takeOver(who.get(), made.code()).statusCode(status);
    leave(who.get(), car).statusCode(status);

    assertThat(database.shares()).isEqualTo(before);
  }

  @Test
  void aCarThatNobodySharesHasAnEmptyList() {
    list(member("anna"), car).statusCode(200).body("shares", empty());
  }

  private List<Map<String, Object>> shares() {
    return list(member("anna"), car).statusCode(200).extract().path("shares");
  }
}
