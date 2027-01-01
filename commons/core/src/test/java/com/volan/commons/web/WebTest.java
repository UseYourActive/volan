package com.volan.commons.web;

import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.emptyOrNullString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;

import com.volan.commons.error.Problem;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.jboss.logmanager.ExtLogRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

@QuarkusTest
class WebTest {

  @ParameterizedTest
  @CsvSource({
    "business, 422, EXAMPLE",
    "notAllowed, 403, EXAMPLE",
    "notFound, 404, EXAMPLE",
    "conflict, 409, EXAMPLE",
    "field, 400, INVALID_REQUEST",
    "tooLarge, 413, TOO_LARGE",
    "tooLargeForTheFramework, 413, TOO_LARGE",
    "system, 503, SYSTEM_UNAVAILABLE",
    "bug, 500, UNEXPECTED"
  })
  void everyFaultHasTheSameFormAndTellsNoSecret(
      final String with, final int status, final String code) {
    given()
        .get("/example/fails?with=" + with)
        .then()
        .statusCode(status)
        .contentType(Problem.MEDIA_TYPE)
        .body("code", is(code))
        .body("status", is(status))
        .body(not(containsString("secret")));
  }

  @Test
  void aWordTheContractDoesNotKnowNamesItsField() {
    given()
        .contentType("application/json")
        .body("{\"product\":\"tea\",\"colour\":\"LOUD\"}")
        .post("/example/wishes")
        .then()
        .statusCode(400)
        .contentType(Problem.MEDIA_TYPE)
        .body("code", is("INVALID_REQUEST"))
        .body("errors.field", contains("colour"))
        .body(not(containsString("LOUD")));
  }

  @Test
  void aFieldRefusedByTheCodeLooksLikeOneRefusedByTheContract() {
    given()
        .get("/example/fails?with=field")
        .then()
        .statusCode(400)
        .body("detail", is("The request breaks the contract."))
        .body("errors.field", contains("size"))
        .body("errors.message", contains("at most 5 today"));
  }

  @Test
  void anotherSystemThatIsAwayTellsWhenToComeBack() {
    given().get("/example/fails?with=system").then().header("Retry-After", is("10"));
  }

  @Test
  void aWrongFieldIsNamed() {
    given()
        .get("/example/validated?size=0")
        .then()
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"))
        .body("errors[0].field", is("size"));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"{}", "{\"product\": \"tea\", \"amount\": \"many\"}", "{\"product\": ", "[]"})
  void aBodyThatDoesNotFitHasTheSameForm(final String body) {
    given()
        .contentType("application/json")
        .body(body)
        .post("/example/wishes")
        .then()
        .statusCode(400)
        .contentType(Problem.MEDIA_TYPE)
        .body("status", is(400))
        .body("code", not(emptyOrNullString()))
        .body("requestId", not(emptyOrNullString()));
  }

  @Test
  void aFieldOfTheWrongKindIsNamed() {
    given()
        .contentType("application/json")
        .body("{\"product\": \"tea\", \"amount\": \"many\"}")
        .post("/example/wishes")
        .then()
        .body("code", is("INVALID_REQUEST"))
        .body("errors[0].field", is("amount"));
  }

  @Test
  void anUnknownAddressHasTheSameForm() {
    given().get("/nothing").then().statusCode(404).body("code", is("HTTP_404"));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "/example/admins/..;/customers",
        "/example/admins/..;x=1/customers",
        "/example/%252e%252e/customers",
        "/example/admins/..%2Fcustomers",
        "/example/a%5Cb"
      })
  void anAmbiguousPathIsRefusedWithoutABody(final String path) {
    anna().urlEncodingEnabled(false).get(path).then().statusCode(400).body(is(""));
  }

  @Test
  void anAmbiguousPathIsRefusedBeforeTheSignInIsLookedAt() {
    final RequestSpecification wrongPassword = given().auth().preemptive().basic("anna", "wrong");

    wrongPassword.get("/example/customers").then().statusCode(401);
    wrongPassword
        .urlEncodingEnabled(false)
        .get("/example/admins/..;/customers")
        .then()
        .statusCode(400)
        .body(is(""));
  }

  @Test
  void anEncodedSlashAloneIsAnUnknownAddress() {
    anna()
        .urlEncodingEnabled(false)
        .get("/example/a%2Fb")
        .then()
        .statusCode(404)
        .contentType(Problem.MEDIA_TYPE)
        .body("code", is("HTTP_404"));
  }

  @Test
  void withoutSignInNobodyGetsIn() {
    given()
        .get("/example/customers")
        .then()
        .statusCode(401)
        .header("WWW-Authenticate", is("Bearer"))
        .body("code", is("NOT_SIGNED_IN"));
  }

  @Test
  void aMissingRoleIsNotExplainedOutside() {
    anna()
        .get("/example/admins")
        .then()
        .statusCode(403)
        .body("code", is("NOT_ALLOWED"))
        .body(not(containsString("admin")));
  }

  @Test
  void anEndpointWithoutARoleIsClosedForEverybody() {
    anna().get("/example/forgotten").then().statusCode(403);
  }

  @Test
  void theNumberOfTheCallerIsKept() {
    anna()
        .header(RequestId.HEADER, "complaint-4711")
        .get("/example/customers")
        .then()
        .statusCode(200)
        .header(RequestId.HEADER, is("complaint-4711"))
        .body(is("complaint-4711"));
  }

  @Test
  void anUnsafeNumberIsReplaced() {
    anna()
        .header(RequestId.HEADER, "x user=admin status=200")
        .get("/example/customers")
        .then()
        .header(RequestId.HEADER, matchesPattern("[0-9a-f-]{36}"));
  }

  @Test
  void theAuditLineIsReallyWritten() {
    // GIVEN
    final List<String> lines = new CopyOnWriteArrayList<>();
    final Handler handler = collectInto(lines);
    Logger.getLogger(AuditFilter.LOG_NAME).addHandler(handler);

    // WHEN
    try {
      anna().get("/example/customers").then().statusCode(200);
      anna().post("/example-contract").then().statusCode(201);
      anna().get("/example/admins").then().statusCode(403);
      // A line break must not start an audit line of its own
      anna()
          .urlEncodingEnabled(false)
          .get("/example/customers/x%0Auser=ben")
          .then()
          .statusCode(200);
    } finally {
      Logger.getLogger(AuditFilter.LOG_NAME).removeHandler(handler);
    }

    // THEN
    assertThat(lines)
        .containsExactly(
            "user=anna action=GET path=/example/customers status=200",
            "user=anna action=POST path=/example-contract status=201",
            "user=anna action=GET path=/example/customers/x_user=ben status=200");
  }

  private static RequestSpecification anna() {
    return given().auth().preemptive().basic("anna", "test");
  }

  private static Handler collectInto(final List<String> lines) {
    return new Handler() {
      @Override
      public void publish(final LogRecord line) {
        lines.add(((ExtLogRecord) line).getFormattedMessage());
      }

      @Override
      public void flush() {}

      @Override
      public void close() {}
    };
  }
}
