package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.PhoneSteps.PHONE_MESSAGES;
import static com.volan.garage.testing.PhoneSteps.choose;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.is;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.Database;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Without the settings of Google, so the choice is kept also where nobody can be told. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class PhoneMessagesResourceTest {

  @Inject Database database;

  @BeforeEach
  void startFresh() {
    database.clean();
  }

  private static void assertWanted(final ValidatableResponse answer, final boolean wanted) {
    assertThat(answer.statusCode(200).extract().<Map<String, Object>>path("$"))
        .isEqualTo(Map.of("wanted", wanted));
  }

  private static ValidatableResponse choiceOf(final String person) {
    return member(person).get(PHONE_MESSAGES).then();
  }

  @Test
  void whoeverNeverChoseWantsMessagesAndAskingWritesNothing() {
    assertWanted(choiceOf("anna"), true);
    assertThat(database.count("t_phone_messages")).isZero();
  }

  @Test
  void theLastChoiceIsKeptAlsoWhenItIsRepeated() {
    for (final boolean wanted : new boolean[] {false, false, true, true, false}) {
      assertWanted(choose(member("anna"), wanted), wanted);
      assertWanted(choiceOf("anna"), wanted);
    }
    assertThat(database.count("t_phone_messages")).isEqualTo(1);
  }

  @Test
  void eachPersonHasTheirOwnChoice() {
    choose(member("anna"), false).statusCode(200);
    assertWanted(choiceOf("ben"), true);

    choose(member("ben"), true).statusCode(200);
    assertWanted(choiceOf("anna"), false);
  }

  @ParameterizedTest
  @ValueSource(strings = {"{}", "{\"wanted\":null}"})
  void aMissingChoiceIsRefusedByNameAndTheOldOneStays(final String body) {
    choose(member("anna"), false).statusCode(200);

    member("anna")
        .contentType(ContentType.JSON)
        .body(body)
        .put(PHONE_MESSAGES)
        .then()
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains("wanted"));

    assertWanted(choiceOf("anna"), false);
  }

  @Test
  void thePathIsClosedWithoutAToken() {
    given().get(PHONE_MESSAGES).then().statusCode(401);
    choose(given(), false).statusCode(401);
    assertThat(database.count("t_phone_messages")).isZero();
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberChooses(final String role) {
    final String token = TestIdentity.token("eve", role);

    given().auth().oauth2(token).get(PHONE_MESSAGES).then().statusCode(403);
    choose(given().auth().oauth2(token), false).statusCode(403);
    assertThat(database.count("t_phone_messages")).isZero();
  }
}
