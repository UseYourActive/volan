package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.FillSteps.but;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.changePaper;
import static com.volan.garage.testing.PaperSteps.deletePaper;
import static com.volan.garage.testing.PaperSteps.insuranceInParts;
import static com.volan.garage.testing.PaperSteps.listPapers;
import static com.volan.garage.testing.PaperSteps.markPart;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.papersOf;
import static com.volan.garage.testing.PaperSteps.part;
import static com.volan.garage.testing.PaperSteps.taxInParts;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The parts of a paper: the whole service, with a real PostgreSQL and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class PaperPaymentResourceTest {

  private static final Map<String, Object> INSURANCE =
      insuranceInParts(
          part("2026-04-01", true),
          part("2026-07-01", true),
          part("2026-10-01", false),
          part("2027-01-01", false));
  private static final Map<String, Object> TAX =
      taxInParts(2026, part("2026-06-30", true), part("2026-10-31", false));

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    car = addedCar("anna", "click-0001");
  }

  private String added(final Map<String, Object> paper) {
    return addPaper(member("anna"), car, UUID.randomUUID().toString(), paper)
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private List<Map<String, Object>> shown() {
    return listPapers(member("anna"), car, "").statusCode(200).extract().path("papers");
  }

  @Test
  void thePartsOfAnInsuranceAndATaxComeBackAsTheyWereSent() {
    final String insurance = added(INSURANCE);
    final String tax = added(TAX);

    assertThat(shown())
        .containsExactly(
            but(but(INSURANCE, "paperId", insurance), "current", true),
            but(but(TAX, "paperId", tax), "current", true));
    assertThat(database.payments()).hasSize(6);
  }

  @Test
  void aChangeReplacesThePartsOfThisPaperOnly() {
    final String other = added(TAX);
    final String paper = added(INSURANCE);
    final Map<String, Object> wanted = insuranceInParts(part("2026-07-01", false));

    changePaper(member("anna"), car, paper, wanted)
        .statusCode(200)
        .body("insurance.payments.dueOn", contains("2026-07-01"))
        .body("insurance.payments.paid", contains(false));
    changePaper(member("anna"), car, paper, but(wanted, "insurance", null))
        .statusCode(200)
        .body("$", not(hasKey("insurance")));

    assertThat(shown()).contains(but(but(TAX, "paperId", other), "current", true));
    assertThat(database.payments()).hasSize(2);
  }

  @Test
  void anEmptyListIsTheSameAsNone() {
    for (final Object none : Arrays.asList(List.of(), null)) {
      final var insurance = new HashMap<String, Object>();
      insurance.put("insurer", "Example Insurance");
      insurance.put("payments", none);
      addPaper(member("anna"), car, "click-0001", but(INSURANCE, "insurance", insurance))
          .statusCode(201)
          .body("insurance", is(Map.of("insurer", "Example Insurance")));
    }
    assertThat(shown()).hasSize(1);
  }

  @Test
  void theKeyOfAPaperWithOtherPartsIsAConflict() {
    addPaper(member("anna"), car, "click-0001", INSURANCE).statusCode(201);
    addPaper(member("anna"), car, "click-0001", INSURANCE).statusCode(201);

    addPaper(member("anna"), car, "click-0001", insuranceInParts(part("2026-04-01", true)))
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));
    assertThat(shown()).hasSize(1);
  }

  /** By adding and by changing. */
  private void isRefused(
      final Map<String, Object> first,
      final Map<String, Object> wrong,
      final int status,
      final String code) {
    final String paper = added(first);
    final var before = database.payments();

    for (final var answer :
        List.of(
            addPaper(member("anna"), car, "click-9999", wrong),
            changePaper(member("anna"), car, paper, wrong))) {
      answer.statusCode(status).body("code", is(code));
    }
    assertThat(database.payments()).isEqualTo(before);
    deletePaper(member("anna"), car, paper).statusCode(204);
  }

  @Test
  void tooManyPartsAreRefused() {
    isRefused(
        INSURANCE,
        insuranceInParts(
            part("2026-04-01", true),
            part("2026-05-01", true),
            part("2026-06-01", true),
            part("2026-07-01", true),
            part("2026-08-01", true)),
        400,
        "INVALID_REQUEST");
    isRefused(
        TAX,
        taxInParts(
            2026, part("2026-04-30", true), part("2026-06-30", true), part("2026-10-31", true)),
        400,
        "INVALID_REQUEST");
  }

  @Test
  void theSameDayTwiceAndALaterDayFirstAreRefused() {
    for (final String second : List.of("2026-06-30", "2026-06-29")) {
      final var first = part("2026-06-30", true);
      isRefused(INSURANCE, insuranceInParts(first, part(second, false)), 400, "INVALID_REQUEST");
      isRefused(TAX, taxInParts(2026, first, part(second, false)), 400, "INVALID_REQUEST");
    }
  }

  @Test
  void aPartWithoutADayOrWithoutSayingWhetherItIsPaidIsRefused() {
    final var noPart = new ArrayList<>();
    noPart.add(null);
    for (final Object wrong :
        List.of(List.of(Map.of("dueOn", "2026-06-30")), List.of(Map.of("paid", true)), noPart)) {
      isRefused(
          INSURANCE,
          but(INSURANCE, "insurance", Map.of("payments", wrong)),
          400,
          "INVALID_REQUEST");
    }
  }

  @Test
  void aPartIsDueFromTheFirstToTheLastDayOfThePaper() {
    added(insuranceInParts(part("2026-04-01", true), part("2027-03-31", false)));
    for (final String outside : List.of("2026-03-31", "2027-04-01")) {
      isRefused(
          INSURANCE, insuranceInParts(part(outside, false)), 422, "PAYMENT_OUTSIDE_THE_PAPER");
    }
    for (final String outside : List.of("2025-12-31", "2027-01-01")) {
      isRefused(TAX, taxInParts(2026, part(outside, false)), 422, "PAYMENT_OUTSIDE_THE_PAPER");
    }
  }

  @Test
  void aPartIsMarkedOnceAndTakenBack() {
    final String paper = added(INSURANCE);
    final Map<String, Object> before = shown().getFirst();
    try (LogLines log = new LogLines()) {
      for (int again = 0; again < 2; again++) {
        markPart(member("anna"), car, paper, "2026-10-01", true)
            .statusCode(200)
            .body("paperId", is(paper))
            .body("insurance.payments.paid", contains(true, true, true, false));
      }
      assertThat(log.text()).containsOnlyOnce("A part of paper " + paper);
    }

    markPart(member("anna"), car, paper, "2026-10-01", false).statusCode(200);
    assertThat(shown()).containsExactly(before);
  }

  @Test
  void aDayWithoutAPartIsNotFound() {
    final String insurance = added(INSURANCE);
    final String vignette = added(paper("VIGNETTE", "2026-04-01", "2027-03-31"));
    added(TAX);
    final var before = database.payments();

    for (final var answer :
        List.of(
            // A part of the tax, but not of the insurance
            markPart(member("anna"), car, insurance, "2026-06-30", true),
            markPart(member("anna"), car, vignette, "2026-04-01", true))) {
      answer.statusCode(404).body("code", is("PAYMENT_NOT_FOUND"));
    }
    markPart(member("anna"), car, UUID.randomUUID(), "2026-10-01", true)
        .statusCode(404)
        .body("code", is("PAPER_NOT_FOUND"));
    markPart(member("anna"), car, insurance, "no-day", true).statusCode(404);
    assertThat(database.payments()).isEqualTo(before);
  }

  @Test
  void whoDoesNotSayWhetherItIsPaidIsRefused() {
    final String paper = added(INSURANCE);

    member("anna")
        .contentType(ContentType.JSON)
        .body("{}")
        .put(papersOf(car) + "/" + paper + "/payments/2026-10-01")
        .then()
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"));
  }

  @Test
  void thePartsOfAnArchivedCarStayAsTheyAre() {
    final String paper = added(INSURANCE);
    archive(member("anna"), car).statusCode(200);
    final var before = database.payments();

    markPart(member("anna"), car, paper, "2026-10-01", true)
        .statusCode(409)
        .body("code", is("CAR_ARCHIVED"));

    assertThat(database.payments()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotMarkAPart() {
    final String hers = added(INSURANCE);
    final String his = addedCar("boris", "click-0001");
    final var before = database.payments();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      markPart(member("boris"), unknown, hers, "2026-10-01", true)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"));
    }
    markPart(member("boris"), his, hers, "2026-10-01", true)
        .statusCode(404)
        .body("code", is("PAPER_NOT_FOUND"));
    assertThat(database.payments()).isEqualTo(before);
  }

  @Test
  void aPartIsClosedWithoutATokenOrTheRole() {
    final String paper = added(INSURANCE);
    final var before = database.payments();

    markPart(given(), car, paper, "2026-10-01", true).statusCode(401);
    for (final String role : List.of("customer", "support")) {
      final RequestSpecification anna = given().auth().oauth2(TestIdentity.token("anna", role));
      markPart(anna, car, paper, "2026-10-01", true).statusCode(403);
    }
    assertThat(database.payments()).isEqualTo(before);
  }

  @Test
  void aDeletedPaperTakesItsPartsAlong() {
    final String deleted = added(INSURANCE);
    added(TAX);

    deletePaper(member("anna"), car, deleted).statusCode(204);

    assertThat(database.payments()).hasSize(2);
  }

  @ParameterizedTest
  @ValueSource(ints = {1, 20})
  void aListTakesAsManyQueriesForManyPapersAsForOne(final int howMany) {
    for (int i = 0; i < howMany; i++) {
      added(INSURANCE);
    }

    assertThat(database.watch(this::shown).queries()).isEqualTo(3);
  }
}
