package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.PhoneSteps.PHONES;
import static com.volan.garage.testing.PhoneSteps.forget;
import static com.volan.garage.testing.PhoneSteps.register;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.is;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.CatalogStandIn;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.Database.Phone;
import com.volan.garage.testing.LogLines;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.IntConsumer;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(CatalogStandIn.class)
class PhoneResourceTest {

  private static final Instant MORNING = Instant.parse("2026-12-31T06:00:00Z");
  private static final String ADDRESS = "made-up:address_of-a-phone";
  private static final int AT_ONCE = 10;

  @Inject Database database;

  @BeforeEach
  void startFresh() {
    database.clean();
    minutesLater(0);
  }

  private static void minutesLater(final int minutes) {
    QuarkusMock.installMockForType(
        Clock.fixed(MORNING.plusSeconds(60L * minutes), ZoneOffset.UTC), Clock.class);
  }

  @Test
  void aPhoneToldTwiceIsOnePhoneSeenLater() {
    final UUID phone = UUID.randomUUID();
    register(member("anna"), phone, ADDRESS).statusCode(204);
    minutesLater(1);
    register(member("anna"), phone, ADDRESS).statusCode(204);

    assertThat(database.phones())
        .containsExactly(new Phone(phone, "anna", ADDRESS, MORNING.plusSeconds(60)));
  }

  @Test
  void aNewAddressReplacesTheOldOne() {
    final UUID phone = UUID.randomUUID();
    register(member("anna"), phone, "old-address").statusCode(204);
    register(member("anna"), phone, "new-address").statusCode(204);

    assertThat(database.phones()).containsExactly(new Phone(phone, "anna", "new-address", MORNING));
  }

  @Test
  void theEleventhPhonePushesOutTheOneNotSeenLongest() {
    final List<UUID> phones = new ArrayList<>();
    final UUID his = UUID.randomUUID();
    register(member("boris"), his, "address-of-boris").statusCode(204);
    for (int i = 0; i < 10; i++) {
      minutesLater(1 + i);
      phones.add(UUID.randomUUID());
      register(member("anna"), phones.get(i), "address-" + i).statusCode(204);
    }
    assertThat(database.phones()).hasSize(11);
    // The oldest is seen again, so the second one is now the one not seen longest
    minutesLater(20);
    register(member("anna"), phones.getFirst(), "address-0").statusCode(204);
    assertThat(database.phones()).hasSize(11);

    final UUID eleventh = UUID.randomUUID();
    minutesLater(21);
    register(member("anna"), eleventh, "address-10").statusCode(204);

    final UUID pushedOut = phones.remove(1);
    phones.add(eleventh);
    phones.add(his);
    assertThat(database.phones())
        .extracting(Phone::id)
        .containsExactlyInAnyOrderElementsOf(phones)
        .doesNotContain(pushedOut);
  }

  @Test
  void aNewPhoneStaysAlsoWhenTheClockWentBack() {
    minutesLater(10);
    for (int i = 0; i < 10; i++) {
      register(member("anna"), UUID.randomUUID(), "address-" + i).statusCode(204);
    }
    minutesLater(0);
    final UUID eleventh = UUID.randomUUID();
    register(member("anna"), eleventh, "address-10").statusCode(204);

    assertThat(database.phones()).hasSize(10).extracting(Phone::id).contains(eleventh);
  }

  @Test
  void aForeignPhoneLooksLikeNoPhoneAndStaysAsItIs() {
    final UUID hers = UUID.randomUUID();
    register(member("anna"), hers, ADDRESS).statusCode(204);
    register(member("boris"), UUID.randomUUID(), "address-of-boris").statusCode(204);
    final List<Phone> before = database.phones();
    minutesLater(1);

    // Also with an address that would otherwise move
    for (final String address : List.of(ADDRESS, "address-of-boris", "new-address")) {
      register(member("boris"), hers, address).statusCode(404).body("code", is("PHONE_NOT_FOUND"));
    }
    for (final UUID phone : List.of(hers, UUID.randomUUID())) {
      forget(member("boris"), phone).statusCode(404).body("code", is("PHONE_NOT_FOUND"));
    }

    assertThat(database.phones()).isEqualTo(before);
  }

  @Test
  void anAddressBelongsToWhoeverRegisteredItLast() {
    final UUID other = UUID.randomUUID();
    register(member("anna"), UUID.randomUUID(), ADDRESS).statusCode(204);
    register(member("anna"), other, "other-address").statusCode(204);
    final UUID his = UUID.randomUUID();
    register(member("boris"), his, ADDRESS).statusCode(204);

    assertThat(database.phones())
        .containsExactlyInAnyOrder(
            new Phone(other, "anna", "other-address", MORNING),
            new Phone(his, "boris", ADDRESS, MORNING));
  }

  @Test
  void theSamePersonWithANewPhoneIdKeepsOnePhone() {
    register(member("anna"), UUID.randomUUID(), ADDRESS).statusCode(204);
    final UUID installedAgain = UUID.randomUUID();
    register(member("anna"), installedAgain, ADDRESS).statusCode(204);

    assertThat(database.phones()).extracting(Phone::id).containsExactly(installedAgain);
  }

  @Test
  void oneAddressAtTheSameMomentIsOneRowAndNoFault() {
    final List<UUID> phones = Stream.generate(UUID::randomUUID).limit(AT_ONCE).toList();
    for (int round = 0; round < 5; round++) {
      database.clean();
      // Two people, each with the same phone or with different ones
      atOnce(
          i ->
              register(member(i % 2 == 0 ? "anna" : "boris"), phones.get(i), ADDRESS)
                  .statusCode(204));
      assertThat(database.phones()).hasSize(1).extracting(Phone::address).containsExactly(ADDRESS);
    }
  }

  @Test
  void onePhoneToldTenTimesAtTheSameMomentIsOneRow() {
    final UUID phone = UUID.randomUUID();
    atOnce(_ -> register(member("anna"), phone, ADDRESS).statusCode(204));

    assertThat(database.phones()).containsExactly(new Phone(phone, "anna", ADDRESS, MORNING));
  }

  @Test
  void twoPeopleWhoSwapTheirAddressesDoNotBlockEachOther() {
    final UUID hers = UUID.randomUUID();
    final UUID his = UUID.randomUUID();
    for (int round = 0; round < 5; round++) {
      atOnce(
          i -> {
            final boolean anna = i % 2 == 0;
            final String address = i % 4 < 2 ? "address-a" : "address-b";
            register(member(anna ? "anna" : "boris"), anna ? hers : his, address).statusCode(204);
          });
    }
    assertThat(database.phones())
        .hasSizeBetween(1, 2)
        .extracting(Phone::address)
        .doesNotHaveDuplicates();
  }

  @Test
  void manyNewPhonesAtTheSameMomentAreAtMostTen() {
    for (int i = 0; i < 5; i++) {
      register(member("anna"), UUID.randomUUID(), "address-before-" + i).statusCode(204);
    }
    atOnce(i -> register(member("anna"), UUID.randomUUID(), "address-" + i).statusCode(204));

    assertThat(database.phones()).hasSize(10);
  }

  private static void atOnce(final IntConsumer work) {
    final CyclicBarrier start = new CyclicBarrier(AT_ONCE);
    try (ExecutorService people = Executors.newFixedThreadPool(AT_ONCE)) {
      final List<CompletableFuture<Void>> calls =
          IntStream.range(0, AT_ONCE)
              .mapToObj(
                  i ->
                      CompletableFuture.runAsync(
                          () -> {
                            await(start);
                            work.accept(i);
                          },
                          people))
              .toList();
      calls.forEach(CompletableFuture::join);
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
  void aForgottenPhoneIsGoneAndTheOthersStay() {
    final UUID lost = UUID.randomUUID();
    final UUID kept = UUID.randomUUID();
    register(member("anna"), lost, ADDRESS).statusCode(204);
    register(member("anna"), kept, "other-address").statusCode(204);

    forget(member("anna"), lost).statusCode(204);

    assertThat(database.phones()).extracting(Phone::id).containsExactly(kept);
    forget(member("anna"), lost).statusCode(404).body("code", is("PHONE_NOT_FOUND"));
  }

  @Test
  void theLongestAddressIsKeptAndStillUnique() {
    // Without repetition, because the database would press a repeated text into a short one
    final String longest =
        Stream.generate(() -> UUID.randomUUID().toString().replace("-", ""))
            .limit(128)
            .reduce("", String::concat);
    assertThat(longest).hasSize(4096);

    register(member("anna"), UUID.randomUUID(), longest).statusCode(204);
    final UUID his = UUID.randomUUID();
    register(member("boris"), his, longest).statusCode(204);

    assertThat(database.phones()).containsExactly(new Phone(his, "boris", longest, MORNING));
  }

  @Test
  void anAddressThatCannotBeOneIsRefused() {
    for (final String wrong : List.of("", "a".repeat(4097), "two words", "a\u0000b", "адрес")) {
      register(member("anna"), UUID.randomUUID(), wrong)
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", contains("address"));
    }
    for (final String body :
        List.of("{}", "{\"address\":null}", "{\"address\":{}}", "{\"addr", "")) {
      member("anna")
          .contentType(ContentType.JSON)
          .body(body)
          .put(PHONES + "/" + UUID.randomUUID())
          .then()
          .statusCode(400);
    }
    assertThat(database.phones()).isEmpty();
  }

  @Test
  void theAddressIsNeverInTheLogAlsoNotAfterAFault() {
    final UUID hers = UUID.randomUUID();
    try (LogLines log = new LogLines()) {
      register(member("anna"), hers, ADDRESS).statusCode(204);
      register(member("boris"), hers, ADDRESS).statusCode(404);
      register(member("boris"), UUID.randomUUID(), ADDRESS).statusCode(204);
      register(member("anna"), hers, ADDRESS + " ").statusCode(400);
      for (final String broken : List.of("{\"address\":{\"%s\":1}}", "{\"address\":\"%s", "%s")) {
        member("anna")
            .contentType(ContentType.JSON)
            .body(broken.formatted(ADDRESS))
            .put(PHONES + "/" + hers)
            .then()
            .statusCode(400);
      }
      database.whileNoPhoneCanBeSaved(
          () ->
              register(member("anna"), hers, ADDRESS)
                  .statusCode(500)
                  .body("code", is("UNEXPECTED")));

      // The fault itself was heard, with what the database said
      assertThat(log.text())
          .contains("Phone " + hers, "Unexpected fault", "no_phone_can_be_saved")
          .doesNotContain(ADDRESS);
    }
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    final UUID phone = UUID.randomUUID();
    register(given(), phone, ADDRESS).statusCode(401);
    register(member("anna"), phone, ADDRESS).statusCode(204);
    forget(given(), phone).statusCode(401);
    assertThat(database.phones()).hasSize(1);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasPhones(final String role) {
    final String token = TestIdentity.token("eve", role);

    register(given().auth().oauth2(token), UUID.randomUUID(), ADDRESS).statusCode(403);
    forget(given().auth().oauth2(token), UUID.randomUUID()).statusCode(403);
    assertThat(database.phones()).isEmpty();
  }
}
