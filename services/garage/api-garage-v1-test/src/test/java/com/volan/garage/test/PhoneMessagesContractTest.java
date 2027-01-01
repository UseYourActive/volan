package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.PhoneMessages;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class PhoneMessagesContractTest {

  private static final String PATH = "/garage/v1/phone-messages";

  private final String anna = "anna-" + UUID.randomUUID();

  @Test
  void aPersonSwitchesTheMessagesOffAndOn() {
    assertWanted(member().get(PATH), true);
    for (final boolean wanted : new boolean[] {false, true}) {
      assertWanted(choose(member(), Map.of("wanted", wanted)), wanted);
      assertWanted(member().get(PATH), wanted);
    }
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final Map<String, Object> off = Map.of("wanted", false);
    assertProblem(choose(member(), Map.of()), 400, "INVALID_REQUEST");
    assertProblem(Cars.nobody().get(PATH), 401, "NOT_SIGNED_IN");
    assertProblem(choose(Cars.nobody(), off), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(PATH), 403, "NOT_ALLOWED");
    assertProblem(choose(Client.signedIn(anna, "customer"), off), 403, "NOT_ALLOWED");
  }

  private RequestSpecification member() {
    return Client.signedIn(anna, "member");
  }

  private static Response choose(final RequestSpecification who, final Map<String, Object> body) {
    return who.contentType(ContentType.JSON).body(body).put(PATH);
  }

  private static void assertWanted(final Response answer, final boolean wanted) {
    assertThat(answer.then().statusCode(200).extract().as(PhoneMessages.class))
        .isEqualTo(new PhoneMessages().wanted(wanted));
  }

  private static void assertProblem(final Response answer, final int status, final String code) {
    final Problem problem =
        answer
            .then()
            .statusCode(status)
            .contentType("application/problem+json")
            .extract()
            .as(Problem.class);
    assertThat(problem.getCode()).isEqualTo(code);
    assertThat(problem.getStatus()).isEqualTo(status);
  }
}
