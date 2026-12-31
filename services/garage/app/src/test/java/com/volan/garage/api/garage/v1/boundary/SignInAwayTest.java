package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.CARS;
import static com.volan.garage.testing.CarSteps.member;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.lessThan;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.LogLines;
import com.volan.garage.testing.SignInStandIn;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.QuarkusTestProfile;
import io.quarkus.test.junit.TestProfile;
import io.restassured.response.Response;
import io.smallrye.jwt.build.Jwt;
import io.smallrye.jwt.build.JwtClaimsBuilder;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Stream;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Named;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * What a member hears while the keys of the sign-in cannot be fetched. The first test needs a
 * service that has just started, and after the last one the keys are good for an hour; the others
 * let the keys run out first.
 */
@QuarkusTest
@TestProfile(SignInAwayTest.KeysOverHttp.class)
@WithTestResource(SignInStandIn.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class SignInAwayTest {

  /** Gives this class a service of its own: whether it has keys is what is tested. */
  public static class KeysOverHttp implements QuarkusTestProfile {}

  private static final int FIRST = 1;
  private static final int LAST = Integer.MAX_VALUE;
  private static final int MANY = 10;
  private static final long LIMIT_MILLIS = 4000;
  private static final Duration BACK_WITHIN = Duration.ofSeconds(10);

  /** The keys are good for one second. */
  private static final Duration RAN_OUT = Duration.ofMillis(1200);

  @Test
  @Order(FIRST)
  void aServiceThatStartsWhileTheSignInHangsSaysSoQuickly() {
    try (LogLines log = new LogLines()) {
      final String token = TestIdentity.token("anna", "member");

      assertAway(given().auth().oauth2(token).get(CARS));

      assertThat(SignInStandIn.fetches()).isEqualTo(1);
      assertThat(log.errors()).contains("No usable answer from sign-in");
      assertThat(log.text()).doesNotContain(token).doesNotContain(token.split("\\.")[2]);
    }
  }

  @Test
  void tenCallsAtTheSameMomentAllHearItQuicklyAfterOneFetch() throws Exception {
    letTheKeysRunOut();
    SignInStandIn.hang();

    try (var callers = Executors.newFixedThreadPool(MANY)) {
      final Callable<Response> call = () -> member("anna").get(CARS);
      final List<Future<Response>> answers =
          callers.invokeAll(Stream.generate(() -> call).limit(MANY).toList());
      for (final Future<Response> answer : answers) {
        assertAway(answer.get());
      }
    }
    assertThat(SignInStandIn.fetches()).isEqualTo(1);
  }

  static Stream<Named<Runnable>> waysToBeAway() {
    return Stream.of(
        Named.of("hangs", SignInStandIn::hang),
        Named.of("answers 500", SignInStandIn::fail),
        Named.of("answers no key set", SignInStandIn::answerWithAPage),
        Named.of("nothing listens", SignInStandIn::disappear));
  }

  @ParameterizedTest
  @MethodSource("waysToBeAway")
  void whenTheKeysRanOutItIsAwayAndBackWithoutARestart(final Runnable goAway) {
    letTheKeysRunOut();
    goAway.run();

    assertAway(member("anna").get(CARS));
    given().get(CARS).then().statusCode(401);

    SignInStandIn.publishForASecond();
    await().atMost(BACK_WITHIN).until(() -> member("anna").get(CARS).statusCode() == 200);
  }

  static Stream<Named<String>> badTokens() {
    final String good = TestIdentity.token("anna", "member");
    final String signatureOfAnother = TestIdentity.token("boris", "member").split("\\.")[2];
    final Instant now = Instant.now();
    return Stream.of(
        Named.of("forged", good.substring(0, good.lastIndexOf('.') + 1) + signatureOfAnother),
        Named.of(
            "ran out",
            TestIdentity.signed(
                claims(TestIdentity.ISSUER)
                    .issuedAt(now.minusSeconds(600))
                    .expiresAt(now.minusSeconds(300)),
                TestIdentity.KEY_ID)),
        Named.of("another audience", TestIdentity.tokenFor("other-system", "anna", "member")),
        Named.of(
            "another issuer",
            TestIdentity.signed(
                claims("https://other-identity").expiresIn(300), TestIdentity.KEY_ID)),
        Named.of(
            "unknown key",
            TestIdentity.signed(claims(TestIdentity.ISSUER).expiresIn(300), "unknown")));
  }

  private static JwtClaimsBuilder claims(final String issuer) {
    return Jwt.issuer(issuer)
        .audience("volan")
        .subject("anna")
        .claim("realm_access", Map.of("roles", List.of("member")));
  }

  @ParameterizedTest
  @MethodSource("badTokens")
  void whileTheKeysAreThereABadTokenIsStillRefused(final String token) {
    waitForKeys();

    given()
        .auth()
        .oauth2(token)
        .get(CARS)
        .then()
        .statusCode(401)
        .body("code", equalTo("NOT_SIGNED_IN"));
  }

  @Test
  @Order(LAST)
  void keysThatAreStillFreshAreNotFetchedAgain() {
    letTheKeysRunOut();
    SignInStandIn.publish();

    for (int call = 0; call < 20; call++) {
      member("anna").get(CARS).then().statusCode(200);
    }

    assertThat(SignInStandIn.fetches()).isEqualTo(1);
  }

  private static void waitForKeys() {
    SignInStandIn.publishForASecond();
    await().atMost(BACK_WITHIN).until(() -> member("anna").get(CARS).statusCode() == 200);
  }

  private static void letTheKeysRunOut() {
    waitForKeys();
    final long fetchedBefore = System.nanoTime();
    await().until(() -> System.nanoTime() - fetchedBefore > RAN_OUT.toNanos());
  }

  private static void assertAway(final Response answer) {
    answer
        .then()
        .statusCode(503)
        .contentType("application/problem+json")
        .header("Retry-After", "10")
        .body("code", equalTo("SYSTEM_UNAVAILABLE"))
        .time(lessThan(LIMIT_MILLIS));
  }
}
