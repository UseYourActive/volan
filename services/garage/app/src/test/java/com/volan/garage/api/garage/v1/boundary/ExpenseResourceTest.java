package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.ExpenseSteps.addExpense;
import static com.volan.garage.testing.ExpenseSteps.changeExpense;
import static com.volan.garage.testing.ExpenseSteps.deleteExpense;
import static com.volan.garage.testing.ExpenseSteps.expense;
import static com.volan.garage.testing.ExpenseSteps.expensesOf;
import static com.volan.garage.testing.ExpenseSteps.listExpenses;
import static com.volan.garage.testing.FillSteps.but;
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
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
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
class ExpenseResourceTest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_NEW_YEARS_EVE = Instant.parse("2026-12-31T21:59:59Z");

  private static final Map<String, Object> REPAIR = expense("REPAIR", "2026-05-02");
  private static final Map<String, Object> PARKING = expense("PARKING", "2026-06-03");
  private static final int AT_ONCE = 10;

  @Inject Database database;

  private String car;

  @BeforeEach
  void startFresh() {
    database.clean();
    stopTheClockAt(LATE_ON_NEW_YEARS_EVE);
    car = addedCar("anna", "click-0001");
  }

  private static void stopTheClockAt(final Instant moment) {
    QuarkusMock.installMockForType(Clock.fixed(moment, ZoneOffset.UTC), Clock.class);
  }

  /** Added by anna to her car. */
  private String added(final Map<String, Object> expense) {
    return addExpense(member("anna"), car, UUID.randomUUID().toString(), expense)
        .statusCode(201)
        .extract()
        .path("expenseId");
  }

  private List<Map<String, Object>> shown() {
    return listExpenses(member("anna"), car, "?size=100")
        .statusCode(200)
        .extract()
        .path("expenses");
  }

  private List<Object> shownIds() {
    return shown().stream().map(expense -> expense.get("expenseId")).toList();
  }

  /** With every field. */
  private static Map<String, Object> complete(final String kind) {
    final Map<String, Object> all = new HashMap<>(expense(kind, "2026-05-02"));
    all.put("odometerKm", 123_456);
    all.put("workshop", "Example Garage");
    all.put("note", "Brakes\nare next");
    return all;
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"MAINTENANCE", "REPAIR", "TYRES", "PARKING", "TOLL", "WASH", "FINE", "OTHER"})
  void anAddedExpenseIsInTheListWordForWord(final String kind) {
    final Map<String, Object> wanted = complete(kind);

    final ValidatableResponse answer =
        addExpense(member("anna"), car, "click-0001", wanted).statusCode(201);

    final Map<String, Object> expense = answer.extract().path("$");
    answer.header("Location", endsWith(expensesOf(car) + "/" + expense.get("expenseId")));
    assertThat(expense).isEqualTo(but(wanted, "expenseId", expense.get("expenseId")));
    assertThat(shown()).containsExactly(expense);
  }

  @Test
  void whatNobodySaysIsAbsent() {
    added(REPAIR);
    added(but(but(REPAIR, "note", " \n "), "workshop", "  "));

    // Absent and not null, as the contract says
    for (final Map<String, Object> expense : shown()) {
      assertThat(expense).containsOnlyKeys("expenseId", "kind", "spentOn", "totalCents", "title");
    }
  }

  @Test
  void spacesAroundWorkshopAndNoteAreRemoved() {
    added(but(but(REPAIR, "note", "  By card "), "workshop", " Example Garage  "));

    assertThat(shown().getFirst())
        .containsEntry("note", "By card")
        .containsEntry("workshop", "Example Garage");
  }

  @Test
  void aChangeReplacesEverythingAndNoOtherExpense() {
    final String kept = added(complete("REPAIR"));
    final String changed = added(complete("TYRES"));
    final Map<String, Object> wanted =
        but(but(expense("FINE", "2026-07-01"), "title", "Too fast"), "totalCents", 5_000);
    final Map<String, Object> expected = but(wanted, "expenseId", changed);

    for (int again = 0; again < 2; again++) {
      final Map<String, Object> answer =
          changeExpense(member("anna"), car, changed, wanted).statusCode(200).extract().path("$");
      assertThat(answer).isEqualTo(expected);
      assertThat(shown()).containsExactly(expected, but(complete("REPAIR"), "expenseId", kept));
    }
  }

  @Test
  void aDeletedExpenseIsGone() {
    final String kept = added(REPAIR);
    final String deleted = added(PARKING);

    deleteExpense(member("anna"), car, deleted).statusCode(204);

    assertThat(shownIds()).containsExactly(kept);
    assertThat(database.expenses()).hasSize(1);
    deleteExpense(member("anna"), car, deleted)
        .statusCode(404)
        .body("code", is("EXPENSE_NOT_FOUND"));
    changeExpense(member("anna"), car, deleted, PARKING)
        .statusCode(404)
        .body("code", is("EXPENSE_NOT_FOUND"));
  }

  @Test
  void theServiceHistoryIsOnlyMaintenanceRepairAndTyres() {
    for (final String kind :
        List.of("PARKING", "MAINTENANCE", "TOLL", "REPAIR", "WASH", "TYRES", "FINE", "OTHER")) {
      added(expense(kind, "2026-05-02"));
    }

    listExpenses(member("anna"), car, "?history=true")
        .statusCode(200)
        .body("expenses.kind", contains("TYRES", "REPAIR", "MAINTENANCE"));
    for (final String all : List.of("", "?history=false")) {
      listExpenses(member("anna"), car, all).statusCode(200).body("expenses", hasSize(8));
    }
    assertThat(inPagesOf(1, "&history=true"))
        .extracting(expense -> expense.get("kind"))
        .containsExactly("TYRES", "REPAIR", "MAINTENANCE");
  }

  @Test
  void theListIsNewestFirstInPagesOfEverySize() {
    final String middle = added(expense("WASH", "2026-05-02"));
    final String oldest = added(expense("REPAIR", "2025-12-31"));
    final String sameDay = added(expense("TOLL", "2026-05-02"));
    final String newest = added(expense("FINE", "2026-06-01"));
    final List<Map<String, Object>> large = shown();
    assertThat(shownIds()).containsExactly(newest, sameDay, middle, oldest);

    for (int size = 1; size <= large.size(); size++) {
      assertThat(inPagesOf(size, "")).as("pages of %d", size).isEqualTo(large);
    }
  }

  private List<Map<String, Object>> inPagesOf(final int size, final String filter) {
    final List<Map<String, Object>> all = new ArrayList<>();
    String after = "";
    while (after != null) {
      final var page =
          listExpenses(member("anna"), car, "?size=" + size + filter + after).statusCode(200);
      final List<Map<String, Object>> expenses = page.extract().path("expenses");
      assertThat(expenses).isNotEmpty().hasSizeLessThanOrEqualTo(size);
      all.addAll(expenses);
      final String next = page.extract().path("nextAfter");
      after = next == null ? null : "&after=" + next;
    }
    return all;
  }

  @Test
  void theNextPageAlsoComesWhenTheLastExpenseOfThePageIsDeleted() {
    final String older = added(REPAIR);
    final String newer = added(PARKING);
    final String next = listExpenses(member("anna"), car, "?size=1").extract().path("nextAfter");
    deleteExpense(member("anna"), car, newer).statusCode(204);

    listExpenses(member("anna"), car, "?size=1&after=" + next)
        .statusCode(200)
        .body("expenses.expenseId", contains(older))
        .body("$", not(hasKey("nextAfter")));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"size=0", "size=101", "after=1", "after=2026-02-30_1", "after=2026-05-02"})
  void aPageThatCannotBeIsRefused(final String query) {
    listExpenses(member("anna"), car, "?" + query)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"));
  }

  @Test
  void aListHasTwentyExpensesWhenNobodySaysHowMany() {
    for (int i = 0; i < 21; i++) {
      added(REPAIR);
    }

    listExpenses(member("anna"), car, "")
        .body("expenses", hasSize(20))
        .body("$", hasKey("nextAfter"));
  }

  @Test
  void aCarWithoutExpensesHasAnEmptyList() {
    listExpenses(member("anna"), car, "")
        .statusCode(200)
        .body("expenses", empty())
        .body("$", not(hasKey("nextAfter")));
  }

  @Test
  void aRepeatedClickIsOneExpense() {
    final Map<String, Object> expense = but(REPAIR, "note", " By card");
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
                            return addExpense(member("anna"), car, "click-0001", expense)
                                .statusCode(201)
                                .extract()
                                .<String>path("expenseId");
                          },
                          people))
              .toList()
              .stream()
              .map(CompletableFuture::join)
              .toList();
    }

    assertThat(ids).hasSize(AT_ONCE).containsOnly(ids.getFirst());
    assertThat(database.expenses()).hasSize(1);
  }

  private static void await(final CyclicBarrier start) {
    try {
      start.await(10, TimeUnit.SECONDS);
    } catch (final Exception e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void aKeyUsedForAnotherExpenseIsAConflict() {
    addExpense(member("anna"), car, "click-0001", REPAIR).statusCode(201);

    addExpense(member("anna"), car, "click-0001", but(REPAIR, "note", "By card"))
        .statusCode(409)
        .body("code", is("IDEMPOTENCY_KEY_REUSED"));

    assertThat(database.expenses()).hasSize(1);
  }

  @Test
  void aKeyBelongsToItsCar() {
    final String other = addedCar("anna", "click-0002");

    addExpense(member("anna"), car, "click-0003", REPAIR).statusCode(201);
    addExpense(member("anna"), other, "click-0003", PARKING).statusCode(201);

    assertThat(database.expenses()).hasSize(2);
    assertThat(shown()).hasSize(1);
  }

  @ParameterizedTest
  @CsvSource({"totalCents, 100000000", "odometerKm, 2000000"})
  void aNumberIsAcceptedUpToItsLimitsAndNotBeyond(final String field, final int most) {
    for (final int allowed : List.of(0, most)) {
      final String id = added(but(REPAIR, field, allowed));
      assertThat(shown().getFirst()).containsEntry(field, allowed);
      deleteExpense(member("anna"), car, id).statusCode(204);
    }
    isRefused(but(REPAIR, field, -1), field);
    isRefused(but(REPAIR, field, most + 1), field);
  }

  @ParameterizedTest
  @CsvSource({"title, 100", "workshop, 80", "note, 1000"})
  void aTextHasAtMostItsLengthAndNoControlCharacters(final String field, final int most) {
    for (final String allowed : List.of("ж", "ж".repeat(most))) {
      final String id = added(but(REPAIR, field, allowed));
      assertThat(shown().getFirst()).containsEntry(field, allowed);
      deleteExpense(member("anna"), car, id).statusCode(204);
    }
    isRefused(but(REPAIR, field, "ж".repeat(most + 1)), field);
    isRefused(but(REPAIR, field, "a\u0000b"), field);
  }

  @Test
  void aTitleIsNotOnlySpaces() {
    isRefused(but(REPAIR, "title", "   "), "title");
  }

  @ParameterizedTest
  @ValueSource(strings = {"kind", "spentOn", "totalCents", "title"})
  void whatEveryExpenseNeedsCannotBeLeftOut(final String field) {
    isRefused(but(REPAIR, field, null), field);
  }

  @Test
  void aKindNobodyKnowsIsRefused() {
    isRefused(but(REPAIR, "kind", "FUEL"), "kind");
  }

  @Test
  void theDayIsNotInTheFutureByTheCalendarInBulgaria() {
    isRefused(expense("REPAIR", "2027-01-01"), "spentOn");
    added(expense("REPAIR", "2026-12-31"));

    stopTheClockAt(LATE_ON_NEW_YEARS_EVE.plusSeconds(1));

    added(expense("REPAIR", "2027-01-01"));
    isRefused(expense("REPAIR", "2027-01-02"), "spentOn");
  }

  @Test
  void theEarliestDayIsInTheYear1900() {
    isRefused(expense("REPAIR", "1899-12-31"), "spentOn");
    isRefused(expense("REPAIR", "-999999999-01-01"), "spentOn");
    added(expense("REPAIR", "1900-01-01"));
  }

  /** By adding and by changing. */
  private void isRefused(final Map<String, Object> wrong, final String field) {
    final String expense = added(REPAIR);
    final var before = database.expenses();

    for (final var answer :
        List.of(
            addExpense(member("anna"), car, "click-9999", wrong),
            changeExpense(member("anna"), car, expense, wrong))) {
      answer
          .statusCode(400)
          .body("code", is("INVALID_REQUEST"))
          .body("errors.field", contains(field));
    }
    assertThat(database.expenses()).isEqualTo(before);
    deleteExpense(member("anna"), car, expense).statusCode(204);
  }

  @Test
  void aStrangerCannotListExpenses() {
    added(REPAIR);

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      for (final String query : List.of("", "?history=true")) {
        listExpenses(member("boris"), unknown, query)
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"))
            .body("$", not(hasKey("expenses")));
      }
    }
  }

  @Test
  void aStrangerCannotAddAnExpense() {
    added(REPAIR);
    final var before = database.expenses();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      // Also a wrong expense: the car is asked first
      for (final var wanted : List.of(PARKING, expense("REPAIR", "2027-01-01"))) {
        addExpense(member("boris"), unknown, "click-0001", wanted)
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"));
      }
    }
    assertThat(database.expenses()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotChangeAnExpense() {
    final String hers = added(REPAIR);
    final String his = addedCar("boris", "click-0001");
    final var before = database.expenses();

    for (final Object expense : List.of(hers, UUID.randomUUID())) {
      changeExpense(member("boris"), car, expense, PARKING)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"));
      changeExpense(member("boris"), his, expense, PARKING)
          .statusCode(404)
          .body("code", is("EXPENSE_NOT_FOUND"));
    }
    assertThat(database.expenses()).isEqualTo(before);
  }

  @Test
  void aStrangerCannotDeleteAnExpense() {
    final String hers = added(REPAIR);
    final String his = addedCar("boris", "click-0001");
    final var before = database.expenses();

    for (final Object expense : List.of(hers, UUID.randomUUID())) {
      deleteExpense(member("boris"), car, expense)
          .statusCode(404)
          .body("code", is("CAR_NOT_FOUND"));
      deleteExpense(member("boris"), his, expense)
          .statusCode(404)
          .body("code", is("EXPENSE_NOT_FOUND"));
    }
    assertThat(database.expenses()).isEqualTo(before);
  }

  @Test
  void theExpensesOfAnArchivedCarAreShownAndNotChanged() {
    final String expense = added(REPAIR);
    archive(member("anna"), car).statusCode(200);
    final var before = database.expenses();

    for (final var answer :
        List.of(
            addExpense(member("anna"), car, "click-0002", PARKING),
            changeExpense(member("anna"), car, expense, PARKING),
            deleteExpense(member("anna"), car, expense))) {
      answer.statusCode(409).body("code", is("CAR_ARCHIVED"));
    }
    assertThat(database.expenses()).isEqualTo(before);
    assertThat(shownIds()).containsExactly(expense);
  }

  @ParameterizedTest
  @ValueSource(strings = {"title", "workshop", "note"})
  void whatTheOwnerWroteIsNeverInTheLogAlsoNotAfterAFault(final String field) {
    final String secret = "made-up-secret-of-the-glovebox";
    final Map<String, Object> written = but(REPAIR, field, secret);
    try (LogLines log = new LogLines()) {
      final String expense = added(written);
      changeExpense(member("anna"), car, expense, but(PARKING, field, secret)).statusCode(200);
      shown();
      addExpense(member("anna"), car, "click-0001", written).statusCode(201);
      addExpense(member("anna"), car, "click-0001", but(PARKING, field, secret)).statusCode(409);
      addExpense(member("anna"), car, "click-0002", but(written, "spentOn", "2027-01-01"))
          .statusCode(400);
      addExpense(member("anna"), car, "click-0002", but(REPAIR, field, secret.repeat(40)))
          .statusCode(400);
      addExpense(member("boris"), car, "click-0002", written).statusCode(404);
      for (final String broken : List.of("{\"%s\":{\"%s\":1}}", "{\"%s\":\"%s", "%s%s")) {
        member("anna")
            .contentType(ContentType.JSON)
            .header("Idempotency-Key", "click-0002")
            .body(broken.formatted(field, secret))
            .post(expensesOf(car))
            .then()
            .statusCode(400);
      }
      database.whileNoExpenseCanBeSaved(
          () -> {
            addExpense(member("anna"), car, "click-0002", written).statusCode(500);
            changeExpense(member("anna"), car, expense, written).statusCode(500);
          });
      deleteExpense(member("anna"), car, expense).statusCode(204);

      // The fault itself was heard, with what the database said
      assertThat(log.text())
          .contains("Expense " + expense, "Unexpected fault", "no_expense_can_be_saved")
          .doesNotContain(secret);
    }
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    everyOperationAnswers(401, null);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasExpenses(final String role) {
    everyOperationAnswers(403, TestIdentity.token("anna", role));
  }

  private void everyOperationAnswers(final int status, final String token) {
    final String expense = added(REPAIR);
    final var before = database.expenses();

    listExpenses(with(token), car, "").statusCode(status);
    addExpense(with(token), car, "click-0002", PARKING).statusCode(status);
    changeExpense(with(token), car, expense, PARKING).statusCode(status);
    deleteExpense(with(token), car, expense).statusCode(status);

    assertThat(database.expenses()).isEqualTo(before);
  }

  private static RequestSpecification with(final String token) {
    return token == null ? given() : given().auth().oauth2(token);
  }
}
