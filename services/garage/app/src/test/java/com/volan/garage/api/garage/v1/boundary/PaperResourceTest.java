package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.FillSteps.but;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.allOf;
import static com.volan.garage.testing.PaperSteps.changePaper;
import static com.volan.garage.testing.PaperSteps.deletePaper;
import static com.volan.garage.testing.PaperSteps.listPapers;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.papersOf;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.LogLines;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class PaperResourceTest {

  private static final Map<String, Object> INSURANCE =
      paper("INSURANCE", "2026-04-01", "2027-03-31");
  private static final Map<String, Object> RENEWED = paper("INSURANCE", "2027-04-01", "2028-03-31");
  private static final int AT_ONCE = 10;

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    car = addedCar("anna", "click-0001");
  }

  /** Added by anna to her car. */
  private String added(final Map<String, Object> paper) {
    return addPaper(member("anna"), car, UUID.randomUUID().toString(), paper)
        .statusCode(201)
        .extract()
        .path("paperId");
  }

  private List<Map<String, Object>> shown() {
    return listPapers(member("anna"), car, "?size=100").statusCode(200).extract().path("papers");
  }

  private List<Object> shownIds() {
    return shown().stream().map(paper -> paper.get("paperId")).toList();
  }

  private List<Object> currentIds() {
    return shown().stream()
        .filter(paper -> Boolean.TRUE.equals(paper.get("current")))
        .map(paper -> paper.get("paperId"))
        .toList();
  }

  @ParameterizedTest
  @ValueSource(strings = {"INSURANCE", "INSPECTION", "VIGNETTE", "TAX"})
  void anAddedPaperIsInTheListWordForWord(final String kind) {
    final Map<String, Object> wanted =
        but(but(but(INSURANCE, "kind", kind), "priceCents", 25_000), "note", "Paid in\ntwo parts");

    final ValidatableResponse answer =
        addPaper(member("anna"), car, "click-0001", wanted).statusCode(201);

    final Map<String, Object> paper = answer.extract().path("$");
    answer.header("Location", endsWith(papersOf(car) + "/" + paper.get("paperId")));
    final Map<String, Object> expected = new HashMap<>(wanted);
    expected.put("paperId", paper.get("paperId"));
    expected.put("current", true);
    assertThat(paper).isEqualTo(expected);
    assertThat(shown()).containsExactly(expected);
  }

  private static Map<String, Object> withAllOf(final String kind) {
    final var its = allOf(kind);
    return but(but(INSURANCE, "kind", kind), its.getKey(), its.getValue());
  }

  @ParameterizedTest
  @ValueSource(strings = {"INSURANCE", "INSPECTION", "VIGNETTE", "TAX"})
  void whatOnlyThisKindHasComesBackAsItWasSentAndGoesWhenItIsLeftOut(final String kind) {
    final String object = allOf(kind).getKey();
    final Map<String, Object> full = withAllOf(kind);
    final Map<String, Object> without = but(full, object, null);

    final Map<String, Object> added =
        addPaper(member("anna"), car, "click-0001", full).statusCode(201).extract().path("$");
    final Object id = added.get("paperId");
    final Map<String, Object> expected = but(but(full, "paperId", id), "current", true);
    assertThat(added).isEqualTo(expected);
    assertThat(shown()).containsExactly(expected);

    changePaper(member("anna"), car, id, without).statusCode(200).body("$", not(hasKey(object)));
    assertThat(shown()).containsExactly(but(expected, object, null));
    assertThat(database.papers().getFirst())
        .extractingByKeys(
            "insurer",
            "policy_number",
            "inspection_result",
            "odometer_km",
            "station",
            "vignette_sort",
            "starts_at",
            "tax_year")
        .containsOnlyNulls();

    final Map<String, Object> changed =
        changePaper(member("anna"), car, id, full).statusCode(200).extract().path("$");
    assertThat(changed).isEqualTo(expected);
    assertThat(shown()).containsExactly(expected);
  }

  @ParameterizedTest
  @ValueSource(strings = {"INSURANCE", "INSPECTION", "VIGNETTE", "TAX"})
  void aPaperFromBeforeIsListedWithoutThem(final String kind) {
    final UUID before = UUID.randomUUID();
    database.insertPaperFromBefore(before, UUID.fromString(car), kind);

    assertThat(shown())
        .containsExactly(
            but(but(but(INSURANCE, "kind", kind), "paperId", before.toString()), "current", true));
  }

  @ParameterizedTest
  @CsvSource({
    "VIGNETTE, TAX, tax",
    "TAX, VIGNETTE, vignette",
    "INSURANCE, INSPECTION, inspection",
    "INSPECTION, INSURANCE, insurance"
  })
  void whatBelongsToAnotherKindIsRefused(
      final String kind, final String other, final String field) {
    isRefused(but(withAllOf(other), "kind", kind), field);
    isRefused(but(withAllOf(kind), field, allOf(other).getValue()), field);
  }

  @Test
  void anInsuranceWithNothingInItIsNoneButStillAMistakeForAnotherKind() {
    final Map<String, Object> nothing =
        but(INSURANCE, "insurance", Map.of("insurer", "  ", "policyNumber", ""));

    addPaper(member("anna"), car, "click-0001", nothing).statusCode(201);
    addPaper(member("anna"), car, "click-0001", INSURANCE).statusCode(201);

    assertThat(shown()).hasSize(1).first().isEqualTo(but(shown().getFirst(), "insurance", null));
    isRefused(but(nothing, "kind", "TAX"), "insurance");
  }

  @ParameterizedTest
  @ValueSource(strings = {"WEEKEND", "WEEK", "MONTH", "QUARTER", "YEAR"})
  void onlyAVignetteForOneDaySaysWhenItStarts(final String sort) {
    final Map<String, Object> vignette = but(INSURANCE, "kind", "VIGNETTE");
    added(but(vignette, "vignette", Map.of("sort", sort)));

    isRefused(but(vignette, "vignette", Map.of("sort", sort, "startsAt", "09:30")), "startsAt");
  }

  @ParameterizedTest
  @CsvSource({
    "INSURANCE, insurer, 80",
    "INSURANCE, policyNumber, 40",
    "INSPECTION, station, 80",
  })
  void aTextOfAKindHasALimitAndNoControlCharactersNorSpacesAround(
      final String kind, final String field, final int longest) {
    final String object = allOf(kind).getKey();
    final Map<String, Object> its = allOf(kind).getValue();
    final Map<String, Object> paper = withAllOf(kind);
    for (final String allowed : List.of("ж".repeat(longest), " Ж ")) {
      final String id = added(but(paper, object, but(its, field, allowed)));
      assertThat(shown().getFirst()).containsEntry(object, but(its, field, allowed.strip()));
      deletePaper(member("anna"), car, id).statusCode(204);
    }
    final String empty = added(but(paper, object, but(its, field, "  ")));
    assertThat(shown().getFirst()).containsEntry(object, but(its, field, null));
    deletePaper(member("anna"), car, empty).statusCode(204);

    for (final String wrong : List.of("ж".repeat(longest + 1), "a\u0000b", "a\nb")) {
      isRefused(but(paper, object, but(its, field, wrong)), field);
    }
  }

  @ParameterizedTest
  @CsvSource({
    "INSPECTION, odometerKm, 0, 2000000, -1, 2000001",
    "TAX, year, 1900, 9999, 1899, 10000",
  })
  void aNumberOfAKindIsAcceptedUpToItsLimitsAndNotBeyond(
      final String kind,
      final String field,
      final int least,
      final int most,
      final int tooSmall,
      final int tooLarge) {
    final String object = allOf(kind).getKey();
    final Map<String, Object> its = allOf(kind).getValue();
    for (final int allowed : List.of(least, most)) {
      final String id = added(but(withAllOf(kind), object, but(its, field, allowed)));
      assertThat(shown().getFirst()).containsEntry(object, but(its, field, allowed));
      deletePaper(member("anna"), car, id).statusCode(204);
    }
    for (final int wrong : List.of(tooSmall, tooLarge)) {
      isRefused(but(withAllOf(kind), object, but(its, field, wrong)), field);
    }
  }

  @ParameterizedTest
  @CsvSource({
    "INSPECTION, result,",
    "INSPECTION, result, GOOD",
    "VIGNETTE, sort,",
    "VIGNETTE, sort, DECADE",
    "VIGNETTE, startsAt, 24:00",
    "VIGNETTE, startsAt, 9:30",
    "VIGNETTE, startsAt, 09:30:15",
    "TAX, year,",
  })
  void whatDoesNotFitTheObjectOfAKindIsRefused(
      final String kind, final String field, final String value) {
    final var its = allOf(kind);
    isRefused(but(withAllOf(kind), its.getKey(), but(its.getValue(), field, value)), field);
  }

  private static Map<String, Object> inspected(
      final String result, final String from, final String until) {
    return but(paper("INSPECTION", from, until), "inspection", Map.of("result", result));
  }

  @Test
  void aFailedInspectionEndsTheSameDayAndNeverReplacesAGoodOne() {
    final String passed = added(inspected("PASSED", "2026-01-10", "2027-01-09"));
    final String failed = added(inspected("FAILED", "2026-12-01", "2026-12-01"));
    assertThat(shownIds()).containsExactly(passed, failed);
    assertThat(currentIds()).containsExactly(passed);
    final var before = database.papers();

    for (final String until : List.of("2026-11-30", "2026-12-02", "2027-11-30")) {
      final Map<String, Object> wrong = inspected("FAILED", "2026-12-01", until);
      for (final var answer :
          List.of(
              addPaper(member("anna"), car, "click-0002", wrong),
              changePaper(member("anna"), car, failed, wrong))) {
        answer.statusCode(422).body("code", is("FAILED_INSPECTION_ENDS_THE_SAME_DAY"));
      }
    }
    assertThat(database.papers()).isEqualTo(before);
  }

  @ParameterizedTest
  @ValueSource(strings = {"INSPECTION", "VIGNETTE", "TAX"})
  void theKindOfAPaperIsFixed(final String other) {
    final String paper = added(withAllOf("INSURANCE"));
    final var before = database.papers();

    changePaper(member("anna"), car, paper, but(RENEWED, "kind", other))
        .statusCode(422)
        .body("code", is("PAPER_KIND_IS_FIXED"));

    assertThat(database.papers()).isEqualTo(before);
  }

  @Test
  void aKeyUsedForAnotherPolicyIsAConflict() {
    final Map<String, Object> insured = withAllOf("INSURANCE");
    final Object first =
        addPaper(member("anna"), car, "click-0001", insured).statusCode(201).extract().path("$");

    addPaper(
            member("anna"),
            car,
            "click-0001",
            but(
                insured,
                "insurance",
                but(allOf("INSURANCE").getValue(), "policyNumber", "EXAMPLE-0002")))
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));

    final Object again =
        addPaper(member("anna"), car, "click-0001", insured).statusCode(201).extract().path("$");
    assertThat(again).isEqualTo(first);
    assertThat(database.papers()).hasSize(1);
  }

  @ParameterizedTest
  @CsvSource({
    "INSURANCE, insurer",
    "INSURANCE, policyNumber",
    "INSPECTION, station",
  })
  void theTextsOfAKindAreNeverInTheLogAlsoNotAfterAFault(final String kind, final String field) {
    final String secret = "made-up-secret-of-the-folder";
    final var its = allOf(kind);
    final Map<String, Object> told =
        but(withAllOf(kind), its.getKey(), but(its.getValue(), field, secret));
    final Map<String, Object> tooLong =
        but(told, its.getKey(), but(its.getValue(), field, secret.repeat(10)));
    try (LogLines log = new LogLines()) {
      final String paper = added(told);
      changePaper(member("anna"), car, paper, but(told, "priceCents", 1)).statusCode(200);
      shown();
      addPaper(member("anna"), car, "click-0001", told).statusCode(201);
      addPaper(member("anna"), car, "click-0001", but(told, "priceCents", 1)).statusCode(409);
      addPaper(member("anna"), car, "click-0002", but(told, "validUntil", "2026-01-01"))
          .statusCode(422);
      addPaper(member("anna"), car, "click-0002", but(told, "kind", "TAX")).statusCode(400);
      addPaper(member("anna"), car, "click-0002", tooLong).statusCode(400);
      changePaper(member("anna"), car, paper, paper("TAX", "2026-01-01", "2026-06-30"))
          .statusCode(422);
      member("anna")
          .contentType(ContentType.JSON)
          .header("Idempotency-Key", "click-0002")
          .body("{\"%s\":{\"%s\":{\"%s\":1}}}".formatted(its.getKey(), field, secret))
          .post(papersOf(car))
          .then()
          .statusCode(400);
      database.whileNoPaperCanBeSaved(
          () -> {
            addPaper(member("anna"), car, "click-0002", told).statusCode(500);
            changePaper(member("anna"), car, paper, told).statusCode(500);
          });
      deletePaper(member("anna"), car, paper).statusCode(204);

      assertThat(log.text())
          .contains("Paper " + paper, "Unexpected fault", "no_paper_can_be_saved")
          .doesNotContain(secret);
    }
  }

  @Test
  void priceAndNoteAreAbsentWhenNobodySaysThem() {
    added(INSURANCE);
    added(but(RENEWED, "note", " \n "));

    // Absent and not null, as the contract says
    for (final Map<String, Object> paper : shown()) {
      assertThat(paper).containsOnlyKeys("paperId", "kind", "validFrom", "validUntil", "current");
    }
  }

  @Test
  void spacesAroundTheNoteAreRemoved() {
    added(but(INSURANCE, "note", "  By card "));

    assertThat(shown().getFirst()).containsEntry("note", "By card");
  }

  @Test
  void aChangeReplacesEverythingAndNoOtherPaper() {
    final String kept = added(but(INSURANCE, "note", "Stays"));
    final String changed = added(but(but(RENEWED, "priceCents", 1), "note", "Goes"));
    final Map<String, Object> wanted = paper("INSURANCE", "2028-01-01", "2028-06-30");
    final Map<String, Object> expected = new HashMap<>(wanted);
    expected.put("paperId", changed);
    expected.put("current", true);
    final Map<String, Object> noLongerCurrent = new HashMap<>(but(INSURANCE, "note", "Stays"));
    noLongerCurrent.put("current", false);

    for (int again = 0; again < 2; again++) {
      final Map<String, Object> answer =
          changePaper(member("anna"), car, changed, wanted).statusCode(200).extract().path("$");
      assertThat(answer).isEqualTo(expected);
      assertThat(shown()).hasSize(2).first().isEqualTo(expected);
    }

    assertThat(shown().getLast())
        .containsAllEntriesOf(noLongerCurrent)
        .containsEntry("paperId", kept);
  }

  @Test
  void aDeletedPaperIsGone() {
    final String kept = added(INSURANCE);
    final String deleted = added(RENEWED);

    deletePaper(member("anna"), car, deleted).statusCode(204);

    assertThat(shownIds()).containsExactly(kept);
    assertThat(database.papers()).hasSize(1);
    deletePaper(member("anna"), car, deleted).statusCode(404).body("code", is("PAPER_NOT_FOUND"));
    changePaper(member("anna"), car, deleted, RENEWED)
        .statusCode(404)
        .body("code", is("PAPER_NOT_FOUND"));
  }

  @Test
  void onlyTheInsuranceThatEndsLaterIsCurrentUntilItIsDeleted() {
    final String later = added(RENEWED);
    final String earlier = added(INSURANCE);
    assertThat(currentIds()).containsExactly(later);

    deletePaper(member("anna"), car, later).statusCode(204);

    assertThat(currentIds()).containsExactly(earlier);
  }

  @Test
  void whichPaperIsCurrentFollowsAChange() {
    final String first = added(INSURANCE);
    final String second = added(RENEWED);

    changePaper(member("anna"), car, second, paper("INSURANCE", "2026-01-01", "2027-03-30"))
        .statusCode(200)
        .body("current", is(false));

    assertThat(currentIds()).containsExactly(first);
  }

  @Test
  void onTheSameDayTheOneAddedLastIsCurrentAlsoAfterAChangeOfTheOther() {
    final String first = added(INSURANCE);
    final String last = added(INSURANCE);

    changePaper(member("anna"), car, first, but(INSURANCE, "priceCents", 1)).statusCode(200);

    assertThat(shownIds()).containsExactly(last, first);
    assertThat(currentIds()).containsExactly(last);
  }

  @Test
  void thePapersOfAnotherCarDoNotMatter() {
    final String hers = added(INSURANCE);
    final String other = addedCar("anna", "click-0002");

    // The same key: it belongs to the car
    addPaper(member("anna"), car, "click-0003", paper("TAX", "2026-01-01", "2026-06-30"))
        .statusCode(201);
    addPaper(member("anna"), other, "click-0003", RENEWED)
        .statusCode(201)
        .body("current", is(true));

    assertThat(currentIds()).hasSize(2).contains(hers);
  }

  @Test
  void theListIsSortedByTheEndInPagesOfEverySize() {
    final String middle = added(paper("TAX", "2026-01-01", "2026-06-30"));
    final String earliest = added(paper("VIGNETTE", "2025-01-01", "2025-12-31"));
    final String sameDay = added(paper("INSURANCE", "2025-07-01", "2026-06-30"));
    final String latest = added(INSURANCE);
    final List<Map<String, Object>> large = shown();
    assertThat(shownIds()).containsExactly(latest, sameDay, middle, earliest);

    for (int size = 1; size <= large.size(); size++) {
      assertThat(inPagesOf(size)).as("pages of %d", size).isEqualTo(large);
    }
  }

  private List<Map<String, Object>> inPagesOf(final int size) {
    final List<Map<String, Object>> all = new ArrayList<>();
    String after = "";
    while (after != null) {
      final var page = listPapers(member("anna"), car, "?size=" + size + after).statusCode(200);
      final List<Map<String, Object>> papers = page.extract().path("papers");
      assertThat(papers).isNotEmpty().hasSizeLessThanOrEqualTo(size);
      all.addAll(papers);
      final String next = page.extract().path("nextAfter");
      after = next == null ? null : "&after=" + next;
    }
    return all;
  }

  @Test
  void theNextPageAlsoComesWhenTheLastPaperOfThePageIsDeleted() {
    final String first = added(INSURANCE);
    final String second = added(RENEWED);
    final String next = listPapers(member("anna"), car, "?size=1").extract().path("nextAfter");
    deletePaper(member("anna"), car, second).statusCode(204);

    listPapers(member("anna"), car, "?size=1&after=" + next)
        .statusCode(200)
        .body("papers.paperId", contains(first))
        .body("$", not(hasKey("nextAfter")));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"size=0", "size=101", "after=1", "after=2026-02-30_1", "after=2026-05-02"})
  void aPageThatCannotBeIsRefused(final String query) {
    listPapers(member("anna"), car, "?" + query)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"));
  }

  @Test
  void aListHasTwentyPapersWhenNobodySaysHowMany() {
    for (int i = 0; i < 21; i++) {
      added(INSURANCE);
    }

    listPapers(member("anna"), car, "").body("papers", hasSize(20)).body("$", hasKey("nextAfter"));
  }

  @Test
  void aCarWithoutPapersHasAnEmptyList() {
    listPapers(member("anna"), car, "")
        .statusCode(200)
        .body("papers", empty())
        .body("$", not(hasKey("nextAfter")));
  }

  @Test
  void aPaperCannotEndBeforeItBeginsButOnTheSameDay() {
    final Map<String, Object> wrong = paper("VIGNETTE", "2026-05-02", "2026-05-01");
    final Map<String, Object> oneDay = paper("VIGNETTE", "2026-05-02", "2026-05-02");
    final String paper = added(oneDay);
    changePaper(member("anna"), car, paper, oneDay).statusCode(200);
    final var before = database.papers();

    for (final var answer :
        List.of(
            addPaper(member("anna"), car, "click-0002", wrong),
            changePaper(member("anna"), car, paper, wrong))) {
      answer.statusCode(422).body("code", is("PAPER_ENDS_BEFORE_IT_BEGINS"));
    }
    assertThat(database.papers()).isEqualTo(before);
  }

  @Test
  void aRepeatedClickIsOnePaper() {
    final Map<String, Object> paper = but(INSURANCE, "note", " By card");
    final CyclicBarrier start = new CyclicBarrier(AT_ONCE);
    final List<String> ids;
    try (ExecutorService people = Executors.newFixedThreadPool(AT_ONCE)) {
      ids =
          IntStream.range(0, AT_ONCE)
              .mapToObj(
                  _ ->
                      CompletableFuture.supplyAsync(
                          () -> {
                            await(start);
                            return addPaper(member("anna"), car, "click-0001", paper)
                                .statusCode(201)
                                .extract()
                                .<String>path("paperId");
                          },
                          people))
              .toList()
              .stream()
              .map(CompletableFuture::join)
              .toList();
    }

    assertThat(ids).hasSize(AT_ONCE).containsOnly(ids.getFirst());
    assertThat(database.papers()).hasSize(1);
  }

  private static void await(final CyclicBarrier start) {
    try {
      start.await(10, TimeUnit.SECONDS);
    } catch (final Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aKeyUsedForAnotherPaperIsAConflict() {
    addPaper(member("anna"), car, "click-0001", INSURANCE).statusCode(201);

    addPaper(member("anna"), car, "click-0001", but(INSURANCE, "note", "By card"))
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));

    assertThat(database.papers()).hasSize(1);
  }

  @Test
  void aPriceIsAcceptedUpToItsLimitsAndNotBeyond() {
    for (final int allowed : List.of(0, 10_000_000)) {
      final String id = added(but(INSURANCE, "priceCents", allowed));
      assertThat(shown().getFirst()).containsEntry("priceCents", allowed);
      deletePaper(member("anna"), car, id).statusCode(204);
    }
    isRefused(but(INSURANCE, "priceCents", -1), "priceCents");
    isRefused(but(INSURANCE, "priceCents", 10_000_001), "priceCents");
  }

  @Test
  void aNoteHasAtMost200CharactersAndNoControlCharacters() {
    final String longest = "ж".repeat(200);
    added(but(RENEWED, "note", longest));
    assertThat(shown().getFirst()).containsEntry("note", longest);

    isRefused(but(INSURANCE, "note", longest + "ж"), "note");
    isRefused(but(INSURANCE, "note", "a\u0000b"), "note");
  }

  @ParameterizedTest
  @ValueSource(strings = {"kind", "validFrom", "validUntil"})
  void whatEveryPaperNeedsCannotBeLeftOut(final String field) {
    isRefused(but(INSURANCE, field, null), field);
  }

  @Test
  void aKindNobodyKnowsIsRefused() {
    isRefused(but(INSURANCE, "kind", "CASCO"), "kind");
  }

  @ParameterizedTest
  @CsvSource({
    "validFrom, 1899-12-31",
    "validFrom, -999999999-01-01",
    "validUntil, +10000-01-01",
    "validUntil, +999999999-12-31",
  })
  void aDayOutsideTheCalendarOfTheContractIsRefused(final String field, final String day) {
    isRefused(but(INSURANCE, field, day), field);
  }

  @Test
  void theFirstAndTheLastDayOfThatCalendarAreAccepted() {
    added(paper("TAX", "1900-01-01", "9999-12-31"));
    added(paper("TAX", "1900-01-01", "1900-01-01"));

    assertThat(inPagesOf(1)).hasSize(2);
  }

  /** By adding and by changing. */
  private void isRefused(final Map<String, Object> wrong, final String field) {
    final String paper = added(INSURANCE);
    final var before = database.papers();

    for (final var answer :
        List.of(
            addPaper(member("anna"), car, "click-9999", wrong),
            changePaper(member("anna"), car, paper, wrong))) {
      answer
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", contains(field));
    }
    assertThat(database.papers()).isEqualTo(before);
    deletePaper(member("anna"), car, paper).statusCode(204);
  }

  @Test
  void aStrangerCannotListPapers() {
    added(INSURANCE);

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      listPapers(member("boris"), unknown, "")
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"))
          .body("$", not(hasKey("papers")));
    }
  }

  @Test
  void aStrangerCannotAddAPaper() {
    added(INSURANCE);
    final var before = database.papers();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      // Also a wrong paper: the car is asked first
      for (final var wanted : List.of(RENEWED, paper("TAX", "2026-05-02", "2026-05-01"))) {
        addPaper(member("boris"), unknown, "click-0001", wanted)
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"));
      }
    }
    assertThat(database.papers()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotChangeAPaper() {
    final String hers = added(INSURANCE);
    final String his = addedCar("boris", "click-0001");
    final var before = database.papers();

    for (final Object paper : List.of(hers, UUID.randomUUID())) {
      changePaper(member("boris"), car, paper, RENEWED)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"));
      changePaper(member("boris"), his, paper, RENEWED)
          .statusCode(404)
          .body("code", is("PAPER_NOT_FOUND"));
    }
    assertThat(database.papers()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotDeleteAPaper() {
    final String hers = added(INSURANCE);
    final String his = addedCar("boris", "click-0001");
    final var before = database.papers();

    for (final Object paper : List.of(hers, UUID.randomUUID())) {
      deletePaper(member("boris"), car, paper).statusCode(404).body("code", is("CAR_NOT_FOUND"));
      deletePaper(member("boris"), his, paper).statusCode(404).body("code", is("PAPER_NOT_FOUND"));
    }
    assertThat(database.papers()).isEqualTo(before);
  }

  @Test
  void aPaperIsNotFoundWithAnotherOwnCar() {
    final String paper = added(INSURANCE);
    final String other = addedCar("anna", "click-0002");
    final var before = database.papers();

    changePaper(member("anna"), other, paper, RENEWED)
        .statusCode(404)
        .body("code", is("PAPER_NOT_FOUND"));
    deletePaper(member("anna"), other, paper).statusCode(404).body("code", is("PAPER_NOT_FOUND"));
    listPapers(member("anna"), other, "").statusCode(200).body("papers", empty());
    assertThat(database.papers()).isEqualTo(before);
  }

  @Test
  void thePapersOfAnArchivedCarAreShownAndNotChanged() {
    final String paper = added(INSURANCE);
    archive(member("anna"), car).statusCode(200);
    final var before = database.papers();

    for (final var answer :
        List.of(
            addPaper(member("anna"), car, "click-0002", RENEWED),
            changePaper(member("anna"), car, paper, RENEWED),
            deletePaper(member("anna"), car, paper))) {
      answer.statusCode(409).body("code", is("CAR_ARCHIVED"));
    }
    assertThat(database.papers()).isEqualTo(before);
    assertThat(currentIds()).containsExactly(paper);
  }

  @Test
  void theNoteIsNeverInTheLogAlsoNotAfterAFault() {
    final String note = "made-up-secret-of-the-glovebox";
    final Map<String, Object> noted = but(INSURANCE, "note", note);
    try (LogLines log = new LogLines()) {
      final String paper = added(noted);
      changePaper(member("anna"), car, paper, but(RENEWED, "note", note)).statusCode(200);
      shown();
      addPaper(member("anna"), car, "click-0001", noted).statusCode(201);
      addPaper(member("anna"), car, "click-0001", but(RENEWED, "note", note)).statusCode(409);
      addPaper(member("anna"), car, "click-0002", but(noted, "validUntil", "2026-01-01"))
          .statusCode(422);
      addPaper(member("anna"), car, "click-0002", but(INSURANCE, "note", note.repeat(10)))
          .statusCode(400);
      addPaper(member("boris"), car, "click-0002", noted).statusCode(404);
      for (final String broken : List.of("{\"note\":{\"%s\":1}}", "{\"note\":\"%s", "%s")) {
        member("anna")
            .contentType(ContentType.JSON)
            .header("Idempotency-Key", "click-0002")
            .body(broken.formatted(note))
            .post(papersOf(car))
            .then()
            .statusCode(400);
      }
      database.whileNoPaperCanBeSaved(
          () -> {
            addPaper(member("anna"), car, "click-0002", noted).statusCode(500);
            changePaper(member("anna"), car, paper, noted).statusCode(500);
          });
      deletePaper(member("anna"), car, paper).statusCode(204);

      // The fault itself was heard, with what the database said
      assertThat(log.text())
          .contains("Paper " + paper, "Unexpected fault", "no_paper_can_be_saved")
          .doesNotContain(note);
    }
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    everyOperationAnswers(401, null);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasPapers(final String role) {
    everyOperationAnswers(403, TestIdentity.token("anna", role));
  }

  private void everyOperationAnswers(final int status, final String token) {
    final String paper = added(INSURANCE);
    final var before = database.papers();

    listPapers(with(token), car, "").statusCode(status);
    addPaper(with(token), car, "click-0002", RENEWED).statusCode(status);
    changePaper(with(token), car, paper, RENEWED).statusCode(status);
    deletePaper(with(token), car, paper).statusCode(status);

    assertThat(database.papers()).isEqualTo(before);
  }

  private static RequestSpecification with(final String token) {
    return token == null ? given() : given().auth().oauth2(token);
  }
}
