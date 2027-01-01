package com.volan.garage.bm.alert.control;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.GoogleStandIn.refusal;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PhoneSteps.choose;
import static com.volan.garage.testing.PhoneSteps.forget;
import static com.volan.garage.testing.PhoneSteps.register;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.hasSize;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.tomakehurst.wiremock.http.Fault;
import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.alert.entity.WakeBE;
import com.volan.garage.bm.phone.boundary.PhoneBF;
import com.volan.garage.bm.reminder.control.ReminderRunBA;
import com.volan.garage.integration.google.boundary.GoogleMessagesESI;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.GoogleStandIn;
import com.volan.garage.testing.LogLines;
import com.volan.garage.testing.Measurements;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.Signature;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** From a reminder to the message that Google gets, with a played Google and a real PostgreSQL. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
@WithTestResource(GoogleStandIn.class)
class WakeSendingBATest {

  private static final LocalDate END = LocalDate.of(2027, 3, 31);
  private static final Instant SEVEN_DAYS_BEFORE = Instant.parse("2027-03-24T12:00:00Z");
  private static final UUID PHONE = UUID.fromString("00000000-0000-4000-8000-000000000001");
  private static final UUID TABLET = UUID.fromString("00000000-0000-4000-8000-000000000002");

  /** No token of the test before is good any more, because each test is a day later. */
  private static int day;

  @Inject Database database;
  @Inject ReminderRunBA reminders;
  @Inject WakeSendingBA sending;
  @Inject WakeChangesBA changes;
  @Inject WakeAccessBA access;
  @Inject PhoneMessagesAccessBA choices;
  @Inject FirebaseSettingsBA settings;
  @Inject PhoneBF phones;
  @Inject GoogleMessagesESI google;
  @Inject Clock clock;
  @Inject ObjectMapper json;

  private Instant now;
  private LocalDate end;

  @BeforeEach
  void startFresh() {
    day++;
    end = END.plusDays(day);
    stopTheClockAt(SEVEN_DAYS_BEFORE.plus(Duration.ofDays(day)));
    database.clean();
    GoogleStandIn.reset();
  }

  private void stopTheClockAt(final Instant moment) {
    now = moment;
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  private void later(final Duration time) {
    stopTheClockAt(now.plus(time));
  }

  private void paperThatEndsSoon(final String owner) {
    final String car = addedCar(owner, "click-0001");
    addPaper(
            member(owner),
            car,
            "click-0002",
            paper("INSPECTION", end.minusYears(1).toString(), end.toString()))
        .statusCode(201);
  }

  private String anotherPaperThatEndsSoon() {
    return addPaper(
            member("anna"),
            addedCar("anna", "click-0003"),
            "click-0004",
            paper("INSPECTION", end.minusYears(1).toString(), end.toString()))
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private void annaHasPhoneAndTablet() {
    register(member("anna"), PHONE, "address-of-the-phone").statusCode(204);
    register(member("anna"), TABLET, "address-of-the-tablet").statusCode(204);
  }

  private void annaHasAPhone() {
    register(member("anna"), PHONE, "address-of-the-phone").statusCode(204);
  }

  private JsonNode read(final String text) {
    try {
      return json.readTree(text);
    } catch (final JsonProcessingException e) {
      throw new IllegalStateException(e);
    }
  }

  private List<JsonNode> messages() {
    return GoogleStandIn.messages().stream().map(this::read).toList();
  }

  private List<String> addresses() {
    return messages().stream()
        .map(message -> message.path("message").path("token").asText())
        .toList();
  }

  @Test
  void aReminderSendsToBothPhonesOnlyThatTheyAreToLook() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");

    reminders.run();
    assertThat(GoogleStandIn.messages()).isEmpty();
    sending.sendWaiting();
    sending.sendWaiting();

    // The whole message, so there is no text to show, no name, no plate and no number of a car
    final String rest =
        "\"data\":{\"look\":\"now\"},\"android\":{\"priority\":\"HIGH\",\"ttl\":\"86400s\"}}}";
    assertThat(messages())
        .containsExactlyInAnyOrder(
            read("{\"message\":{\"token\":\"address-of-the-phone\"," + rest),
            read("{\"message\":{\"token\":\"address-of-the-tablet\"," + rest));
    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void aPersonWithoutAPhoneGetsAReminderAndNoMessage() {
    paperThatEndsSoon("anna");

    reminders.run();
    sending.sendWaiting();

    assertThat(database.reminders()).hasSize(1);
    assertThat(GoogleStandIn.messages()).isEmpty();
  }

  @Test
  void aSecondPersonGetsNoMessage() {
    annaHasAPhone();
    register(member("ben"), TABLET, "address-of-ben").statusCode(204);
    paperThatEndsSoon("anna");

    reminders.run();
    sending.sendWaiting();

    assertThat(addresses()).containsExactly("address-of-the-phone");
  }

  @Test
  void aPhoneThatIsSomebodyElsesMeanwhileGetsNoMessage() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();
    forget(member("anna"), PHONE).statusCode(204);
    register(member("ben"), PHONE, "address-of-the-phone").statusCode(204);

    sending.sendWaiting();

    assertThat(GoogleStandIn.messages()).isEmpty();
    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void whoeverSwitchedOffGetsTheReminderInTheListAndNoMessage() {
    annaHasPhoneAndTablet();
    choose(member("anna"), false).statusCode(200);
    paperThatEndsSoon("anna");

    reminders.run();
    assertThat(database.count("t_wake")).isZero();
    sending.sendWaiting();

    final List<Map<String, Object>> made = database.reminders();
    assertThat(made).hasSize(1);
    member("anna").get("/garage/v1/reminders").then().statusCode(200).body("reminders", hasSize(1));
    assertThat(database.events(made.getFirst().get("car_id").toString())).contains("ReminderDue");
    assertThat(GoogleStandIn.messages()).isEmpty();
    assertThat(database.phones()).hasSize(2);
  }

  @Test
  void aMessageThatWaitsForItsNextTryIsNotSentAfterSwitchingOff() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answerFirst(1, refusal(503, "UNAVAILABLE", ""));
    sending.sendWaiting();
    assertThat(GoogleStandIn.messages()).hasSize(1);
    assertThat(database.count("t_wake")).isEqualTo(1);

    choose(member("anna"), false).statusCode(200);
    assertThat(database.count("t_wake")).isZero();
    // Also not after switching on again
    choose(member("anna"), true).statusCode(200);
    later(Duration.ofHours(2));
    sending.sendWaiting();

    assertThat(GoogleStandIn.messages()).hasSize(1);
  }

  @Test
  void whatIsNotedWhileSomebodySwitchesOffIsDroppedAndTheOthersAreTold() {
    annaHasAPhone();
    register(member("ben"), TABLET, "address-of-ben").statusCode(204);
    choose(member("anna"), false).statusCode(200);
    // As a reminder does that read the choice before and is saved after it
    access.insert(new WakeBE(UUID.randomUUID(), PHONE, "anna", 0), now.minusSeconds(1));
    access.insert(new WakeBE(UUID.randomUUID(), TABLET, "ben", 0), now);

    sending.sendWaiting();

    assertThat(addresses()).containsExactly("address-of-ben");
    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void afterSwitchingOnOnlyTheNextReminderWakesThePhones() {
    annaHasAPhone();
    choose(member("anna"), false).statusCode(200);
    paperThatEndsSoon("anna");
    reminders.run();
    choose(member("anna"), true).statusCode(200);

    reminders.run();
    sending.sendWaiting();
    assertThat(database.reminders()).hasSize(1);
    assertThat(GoogleStandIn.messages()).isEmpty();

    final String next = anotherPaperThatEndsSoon();
    reminders.run();
    sending.sendWaiting();
    assertThat(database.steps(next)).hasSize(1);
    assertThat(addresses()).containsExactly("address-of-the-phone");
  }

  @Test
  void theChoiceOfOnePersonChangesNothingForAnother() {
    annaHasAPhone();
    register(member("ben"), TABLET, "address-of-ben").statusCode(204);
    paperThatEndsSoon("anna");
    paperThatEndsSoon("ben");
    reminders.run();
    assertThat(database.count("t_wake")).isEqualTo(2);

    choose(member("anna"), false).statusCode(200);
    sending.sendWaiting();

    assertThat(addresses()).containsExactly("address-of-ben");
  }

  @Test
  void afterThree503TheFourthTryIsTheOnlyOneThatIsSent() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answerFirst(3, refusal(503, "UNAVAILABLE", "address-of-the-phone"));

    sending.sendWaiting();
    sending.sendWaiting();
    assertThat(GoogleStandIn.messages()).hasSize(1);
    for (final int minutes : List.of(1, 2, 4)) {
      // A moment too early nothing happens; the pause is up to a fifth longer
      later(Duration.ofMinutes(minutes).minusSeconds(1));
      final int before = GoogleStandIn.messages().size();
      sending.sendWaiting();
      assertThat(GoogleStandIn.messages()).hasSize(before);
      later(Duration.ofSeconds(1 + minutes * 12L));
      sending.sendWaiting();
      assertThat(GoogleStandIn.messages()).hasSize(before + 1);
    }

    assertThat(database.count("t_wake")).isZero();
    later(Duration.ofHours(2));
    sending.sendWaiting();
    assertThat(GoogleStandIn.messages()).hasSize(4);
  }

  @Test
  void anAddressGoogleDoesNotKnowDeletesOnlyThisPhone() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answerFor(
        "address-of-the-phone", refusal(404, "UNREGISTERED", "address-of-the-phone"));

    sending.sendWaiting();

    assertThat(database.phones()).extracting(Database.Phone::id).containsExactly(TABLET);
    assertThat(addresses())
        .containsExactlyInAnyOrder("address-of-the-phone", "address-of-the-tablet");
    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void aPhoneThatToldANewAddressMeanwhileStays() {
    annaHasAPhone();
    final var before = phones.find(PHONE, "anna").orElseThrow();
    register(member("anna"), PHONE, "newer-address").statusCode(204);

    phones.forgetUnreachable(before);

    assertThat(database.phones())
        .extracting(Database.Phone::address)
        .containsExactly("newer-address");
  }

  @Test
  void aWrongKeyDeletesNoPhoneAndTheMessageGoesOutWithTheRightOne() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();

    GoogleStandIn.answerToTheKey(400, "{\"error\":\"invalid_grant\"}");
    sending.sendWaiting();
    assertThat(GoogleStandIn.messages()).isEmpty();
    GoogleStandIn.giveTokens();
    GoogleStandIn.answer(refusal(403, "SENDER_ID_MISMATCH", "address-of-the-phone"));
    later(Duration.ofMinutes(2));
    sending.sendWaiting();
    GoogleStandIn.answer(refusal(401, "UNAUTHENTICATED", "address-of-the-phone"));
    later(Duration.ofMinutes(5));
    sending.sendWaiting();
    assertThat(database.phones()).hasSize(2);
    assertThat(database.count("t_wake")).isEqualTo(2);

    GoogleStandIn.reset();
    later(Duration.ofHours(2));
    sending.sendWaiting();
    assertThat(addresses())
        .containsExactlyInAnyOrder("address-of-the-phone", "address-of-the-tablet");
  }

  @Test
  void whileGoogleIsAwayATurnAsksOnlyOnce() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answer(refusal(503, "UNAVAILABLE", ""));

    sending.sendWaiting();

    assertThat(GoogleStandIn.messages()).hasSize(1);
  }

  @Test
  void aMessageThatGoogleRefusesDoesNotStopTheOthers() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answerFor(
        "address-of-the-phone", refusal(400, "INVALID_ARGUMENT", "address-of-the-phone"));

    sending.sendWaiting();

    assertThat(addresses())
        .containsExactlyInAnyOrder("address-of-the-phone", "address-of-the-tablet");
    assertThat(database.phones()).hasSize(2);
    assertThat(database.count("t_wake")).isEqualTo(1);
  }

  @Test
  void whileGoogleDoesNotAnswerAReminderIsMadeWithoutWaiting() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();
    register(member("ben"), TABLET, "address-of-ben").statusCode(204);
    paperThatEndsSoon("ben");
    GoogleStandIn.hang();

    final CompletableFuture<Void> turn = CompletableFuture.runAsync(sending::sendWaiting);
    await().until(() -> GoogleStandIn.messages().size() == 1);
    reminders.run();

    assertThat(turn).isNotDone();
    assertThat(database.reminders()).hasSize(2);
    assertThat(database.count("t_wake")).isEqualTo(2);
    // And the turn itself ends, long before the answer would come
    assertThat(turn).succeedsWithin(Duration.ofSeconds(10));
    assertThat(access.failingSince()).contains(now);
  }

  @Test
  void twoCopiesOfTheServiceSendEachMessageOnce() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answer(GoogleStandIn.ok().withFixedDelay(300));

    CompletableFuture.allOf(
            CompletableFuture.runAsync(sending::sendWaiting),
            CompletableFuture.runAsync(sending::sendWaiting))
        .join();

    assertThat(addresses())
        .containsExactlyInAnyOrder("address-of-the-phone", "address-of-the-tablet");
  }

  @Test
  void aTryThatNeverEndedIsRepeatedAfterAMinute() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();
    assertThat(changes.takeNext()).isPresent();

    later(Duration.ofSeconds(59));
    sending.sendWaiting();
    assertThat(GoogleStandIn.messages()).isEmpty();
    later(Duration.ofSeconds(1));
    sending.sendWaiting();

    assertThat(GoogleStandIn.messages()).hasSize(1);
  }

  @Test
  void afterADayAMessageIsGivenUp() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();

    later(Duration.ofHours(24).plusSeconds(1));
    sending.sendWaiting();

    assertThat(GoogleStandIn.messages()).isEmpty();
    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void aMessageIsNotedOnlyTogetherWithAReminder() {
    annaHasAPhone();

    assertThatThrownBy(() -> changes.noteFor("anna"))
        .hasMessageContaining("Transaction is required");

    assertThat(database.count("t_wake")).isZero();
  }

  @Test
  void oneSignedQuestionBringsTheTokenForAllMessages() throws GeneralSecurityException {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();

    sending.sendWaiting();

    assertThat(GoogleStandIn.tokensOfTheMessages())
        .hasSize(2)
        .containsOnly("Bearer " + GoogleStandIn.TOKEN);
    assertThat(GoogleStandIn.questionsForAToken()).hasSize(1);
    final Map<String, String> question =
        List.of(GoogleStandIn.questionsForAToken().getFirst().split("&")).stream()
            .map(part -> part.split("=", 2))
            .collect(
                Collectors.toMap(
                    part -> part[0], part -> URLDecoder.decode(part[1], StandardCharsets.UTF_8)));
    assertThat(question)
        .containsEntry("grant_type", "urn:ietf:params:oauth:grant-type:jwt-bearer")
        .containsOnlyKeys("grant_type", "assertion");
    final String[] parts = question.get("assertion").split("\\.");
    final Signature signature = Signature.getInstance("SHA256withRSA");
    signature.initVerify(GoogleStandIn.publicKey());
    signature.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
    assertThat(signature.verify(Base64.getUrlDecoder().decode(parts[2]))).isTrue();
    final JsonNode claims =
        read(new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8));
    assertThat(claims.path("iss").asText()).isEqualTo(GoogleStandIn.ACCOUNT);
    assertThat(claims.path("aud").asText()).endsWith("/token");
    assertThat(claims.path("scope").asText())
        .isEqualTo("https://www.googleapis.com/auth/firebase.messaging");
    assertThat(claims.path("iat").asLong()).isEqualTo(now.getEpochSecond());
    assertThat(claims.path("exp").asLong()).isEqualTo(now.getEpochSecond() + 300);
  }

  @Test
  void neitherTheKeyNorAnAddressIsEverInTheLog() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    try (LogLines log = new LogLines()) {
      reminders.run();
      GoogleStandIn.answerToTheKey(401, "{\"error\":\"invalid_client\"}");
      sending.sendWaiting();
      GoogleStandIn.giveTokens();
      for (final var answer :
          List.of(
              refusal(401, "UNAUTHENTICATED", "address-of-the-phone"),
              refusal(400, "INVALID_ARGUMENT", "address-of-the-phone"),
              refusal(503, "UNAVAILABLE", "address-of-the-phone"),
              GoogleStandIn.ok().withFault(Fault.EMPTY_RESPONSE),
              refusal(404, "UNREGISTERED", "address-of-the-phone"))) {
        GoogleStandIn.answer(answer);
        later(Duration.ofMinutes(80));
        sending.sendWaiting();
      }

      assertThat(database.phones()).isEmpty();
      assertThat(log.text())
          .contains(
              "no token, HTTP 401 invalid_client",
              "HTTP 401 UNAUTHENTICATED",
              "HTTP 400 INVALID_ARGUMENT",
              "HTTP 503 UNAVAILABLE",
              "Google does not know its address")
          .doesNotContain("address-of-the")
          .doesNotContain(GoogleStandIn.TOKEN)
          .doesNotContain(GoogleStandIn.keyText().substring(0, 40))
          .doesNotContain("PRIVATE KEY");
    }
  }

  @Test
  void sentRefusedAndTheLastGoodOneAreMeasured() {
    annaHasAPhone();
    paperThatEndsSoon("anna");
    reminders.run();
    try (Measurements measured = new Measurements()) {
      final WakeSendingBA copy =
          new WakeSendingBA(
              settings, changes, access, choices, phones, google, clock, measured.meter());
      GoogleStandIn.answer(refusal(503, "UNAVAILABLE", ""));
      copy.sendWaiting();
      later(Duration.ofMinutes(61));
      copy.measure();
      // More than the hour after which the alarm rings
      assertThat(measured.now())
          .isEqualTo(Map.of("alerts.google.refused", 1.0, "alerts.google.failing.age", 3_660.0));

      GoogleStandIn.reset();
      copy.sendWaiting();
      copy.measure();
      assertThat(measured.now())
          .isEqualTo(
              Map.of(
                  "alerts.google.refused", 1.0,
                  "alerts.google.sent", 1.0,
                  "alerts.google.last.good", (double) now.getEpochSecond(),
                  "alerts.google.failing.age", 0.0));
    }
  }

  @Test
  void oneMessageThatGoesThroughEndsTheFailureOfAll() {
    annaHasPhoneAndTablet();
    paperThatEndsSoon("anna");
    reminders.run();
    GoogleStandIn.answer(refusal(400, "INVALID_ARGUMENT", ""));
    sending.sendWaiting();
    later(Duration.ofMinutes(50));
    assertThat(sending.failingFor()).hasMinutes(50);

    GoogleStandIn.answerFor("address-of-the-tablet", GoogleStandIn.ok());
    sending.sendWaiting();

    assertThat(database.count("t_wake")).isEqualTo(1);
    assertThat(sending.failingFor()).isZero();
  }
}
