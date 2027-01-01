package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.AttachmentSteps.attach;
import static com.volan.garage.testing.AttachmentSteps.deleteAttachment;
import static com.volan.garage.testing.AttachmentSteps.listAttachments;
import static com.volan.garage.testing.AttachmentSteps.openAttachment;
import static com.volan.garage.testing.AttachmentSteps.pdf;
import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.change;
import static com.volan.garage.testing.CarSteps.list;
import static com.volan.garage.testing.CarSteps.listArchived;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.CarSteps.open;
import static com.volan.garage.testing.CarSteps.restore;
import static com.volan.garage.testing.CostSteps.askCosts;
import static com.volan.garage.testing.ExpenseSteps.addExpense;
import static com.volan.garage.testing.ExpenseSteps.changeExpense;
import static com.volan.garage.testing.ExpenseSteps.deleteExpense;
import static com.volan.garage.testing.ExpenseSteps.expense;
import static com.volan.garage.testing.ExpenseSteps.listExpenses;
import static com.volan.garage.testing.FillSteps.changeFill;
import static com.volan.garage.testing.FillSteps.deleteFill;
import static com.volan.garage.testing.FillSteps.full;
import static com.volan.garage.testing.FillSteps.listFills;
import static com.volan.garage.testing.FillSteps.note;
import static com.volan.garage.testing.ImportSteps.checkFills;
import static com.volan.garage.testing.ImportSteps.importFills;
import static com.volan.garage.testing.PaperSteps.addPaper;
import static com.volan.garage.testing.PaperSteps.changePaper;
import static com.volan.garage.testing.PaperSteps.deletePaper;
import static com.volan.garage.testing.PaperSteps.insuranceInParts;
import static com.volan.garage.testing.PaperSteps.listPapers;
import static com.volan.garage.testing.PaperSteps.markPart;
import static com.volan.garage.testing.PaperSteps.paper;
import static com.volan.garage.testing.PaperSteps.part;
import static com.volan.garage.testing.ParkingSteps.askParking;
import static com.volan.garage.testing.PhotoSteps.deletePhoto;
import static com.volan.garage.testing.PhotoSteps.openPhoto;
import static com.volan.garage.testing.PhotoSteps.putPhoto;
import static com.volan.garage.testing.ProposalSteps.askProposal;
import static com.volan.garage.testing.ShareSteps.details;
import static com.volan.garage.testing.ShareSteps.end;
import static com.volan.garage.testing.ShareSteps.leave;
import static com.volan.garage.testing.ShareSteps.made;
import static com.volan.garage.testing.ShareSteps.share;
import static com.volan.garage.testing.ShareSteps.shared;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.is;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.testing.ContractOperations;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.Pictures;
import com.volan.garage.testing.ShareSteps;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Who gets what from every operation of a car. {@link #TABLE} has to name each operation with
 * {carId} in the contract; a new one is for the owner only, unless the decision about sharing says
 * otherwise (docs/decisions/0008 of the project).
 */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class SharedAccessTest {

  private static final int OK = 200;
  private static final int ADDED = 201;
  private static final int DONE = 204;

  /** 403 with CAR_NOT_YOURS */
  private static final int NOT_YOURS = 403;

  /** 404 with CAR_NOT_FOUND, like for a car that does not exist */
  private static final int NOTHING = 404;

  private static final Map<String, Object> PAPER = paper("VIGNETTE", "2026-05-01", "2027-04-30");
  private static final Map<String, Object> FILL = full("2026-06-01", 12_000, 30_000);
  private static final Map<String, Object> EXPENSE = expense("WASH", "2026-06-01");

  /**
   * The columns are for a stranger, who looks only, who may add, whose sharing ended, the owner.
   */
  private static final List<Row> TABLE =
      List.of(
          row("getCar", (who, a) -> open(who, a.car), NOTHING, OK, OK, NOTHING, OK),
          row(
              "changeCar",
              (who, a) -> change(who, a.car, Map.of("name", "Old van")),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              OK),
          row(
              "archiveCar",
              (who, a) -> archive(who, a.car),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              OK),
          row(
              "restoreCar",
              (who, a) -> restore(who, a.car),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              DONE),
          row("listPapers", (who, a) -> listPapers(who, a.car, ""), NOTHING, OK, OK, NOTHING, OK),
          row(
              "addPaper",
              (who, a) -> addPaper(who, a.car, newKey(), PAPER),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              ADDED),
          row(
              "changePaper",
              (who, a) ->
                  changePaper(who, a.car, a.paper, paper("INSURANCE", "2026-04-02", "2027-04-01")),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              OK),
          row(
              "deletePaper",
              (who, a) -> deletePaper(who, a.car, a.paper),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              DONE),
          row(
              "changePayment",
              (who, a) -> markPart(who, a.car, a.paper, "2026-10-01", true),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              OK),
          row("listFills", (who, a) -> listFills(who, a.car, ""), NOTHING, OK, OK, NOTHING, OK),
          // Who may add gets more here with #361
          row(
              "addFill",
              (who, a) -> note(who, a.car, newKey(), FILL),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              ADDED),
          row(
              "changeFill",
              (who, a) -> changeFill(who, a.car, a.fill, FILL),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              OK),
          row(
              "deleteFill",
              (who, a) -> deleteFill(who, a.car, a.fill),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              DONE),
          row(
              "listExpenses",
              (who, a) -> listExpenses(who, a.car, ""),
              NOTHING,
              OK,
              OK,
              NOTHING,
              OK),
          row(
              "addExpense",
              (who, a) -> addExpense(who, a.car, newKey(), EXPENSE),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              ADDED),
          row(
              "changeExpense",
              (who, a) -> changeExpense(who, a.car, a.expense, EXPENSE),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              OK),
          row(
              "deleteExpense",
              (who, a) -> deleteExpense(who, a.car, a.expense),
              NOTHING,
              NOT_YOURS,
              NOT_YOURS,
              NOTHING,
              DONE),
          row("getCosts", (who, a) -> askCosts(who, a.car, ""), NOTHING, OK, OK, NOTHING, OK),
          // The picture and the text for parking follow with #367
          ownerOnly("getCarPhoto", (who, a) -> openPhoto(who, a.car), OK),
          ownerOnly("putCarPhoto", (who, a) -> putPhoto(who, a.car, Pictures.png()), OK),
          ownerOnly("deleteCarPhoto", (who, a) -> deletePhoto(who, a.car), DONE),
          ownerOnly("getParking", (who, a) -> askParking(who, a.car), OK),
          ownerOnly(
              "proposePaper",
              (who, a) -> askProposal(who, a.car, "?kind=INSURANCE&from=2027-01-01"),
              OK),
          ownerOnly("checkImport", (who, a) -> checkFills(who, a.car, List.of(FILL)), OK),
          ownerOnly(
              "addImport", (who, a) -> importFills(who, a.car, newKey(), List.of(FILL)), ADDED),
          ownerOnly("listAttachments", (who, a) -> listAttachments(who, a.car, ""), OK),
          ownerOnly(
              "addAttachment",
              (who, a) -> attach(who, a.car, "expenseId=" + a.expense, pdf(100)),
              ADDED),
          ownerOnly(
              "getAttachmentContent", (who, a) -> openAttachment(who, a.car, a.attachment), OK),
          ownerOnly(
              "deleteAttachment", (who, a) -> deleteAttachment(who, a.car, a.attachment), DONE),
          ownerOnly("listShares", (who, a) -> ShareSteps.list(who, a.car), OK),
          ownerOnly(
              "addShare",
              (who, a) -> share(who, a.car, newKey(), details("Somebody", "ADD")),
              ADDED),
          ownerOnly(
              "changeShare",
              (who, a) -> ShareSteps.change(who, a.car, a.share, details("Somebody", "ADD")),
              OK),
          ownerOnly("endShare", (who, a) -> end(who, a.car, a.share), DONE),
          // The owner has nothing to leave
          row("leaveCar", (who, a) -> leave(who, a.car), NOTHING, DONE, DONE, NOTHING, NOTHING));

  @Inject Database database;

  private About anna;

  /** What of Anna the calls are about. */
  private record About(
      String car, String paper, String fill, String expense, String attachment, String share) {

    About withCar(final String other) {
      return new About(other, paper, fill, expense, attachment, share);
    }
  }

  private interface Call extends BiFunction<RequestSpecification, About, ValidatableResponse> {}

  private record Row(
      String operation, Call call, int stranger, int reads, int adds, int ended, int owner) {

    @Override
    public String toString() {
      return operation;
    }
  }

  private static Row row(
      final String operation,
      final Call call,
      final int stranger,
      final int reads,
      final int adds,
      final int ended,
      final int owner) {
    return new Row(operation, call, stranger, reads, adds, ended, owner);
  }

  private static Row ownerOnly(final String operation, final Call call, final int owner) {
    return row(operation, call, NOTHING, NOTHING, NOTHING, NOTHING, owner);
  }

  private static String newKey() {
    return UUID.randomUUID().toString();
  }

  static List<Row> table() {
    return TABLE;
  }

  /** Boris is a stranger, Rita looks only, Adam may add, Eve was ended by Anna, and Leo left. */
  @BeforeEach
  void aSharedCarWithEverything() {
    database.clean();
    QuarkusMock.installMockForType(
        Clock.fixed(Instant.parse("2026-12-31T06:00:00Z"), ZoneOffset.UTC), Clock.class);
    final var owner = member("anna");
    final String car = addedCar("anna", "click-0001");
    final Map<String, Object> insurance =
        insuranceInParts(part("2026-04-01", true), part("2026-10-01", false));
    final String paper = idIn(addPaper(owner, car, newKey(), insurance), "paperId");
    final String fill =
        idIn(note(member("anna"), car, newKey(), full("2026-05-02", 10_800, 28_000)), "fillId");
    final String expense =
        idIn(
            addExpense(member("anna"), car, newKey(), expense("REPAIR", "2026-05-03")),
            "expenseId");
    final String attachment =
        idIn(attach(member("anna"), car, "paperId=" + paper, pdf(100)), "attachmentId");
    putPhoto(member("anna"), car, Pictures.png()).statusCode(OK);
    shared("anna", car, "rita", "READ");
    shared("anna", car, "adam", "ADD");
    end(member("anna"), car, shared("anna", car, "eve", "ADD").shareId()).statusCode(DONE);
    shared("anna", car, "leo", "ADD");
    leave(member("leo"), car).statusCode(DONE);
    anna =
        new About(
            car, paper, fill, expense, attachment, made("anna", car, "Still waits").shareId());
  }

  private static String idIn(final ValidatableResponse answer, final String field) {
    return answer.statusCode(ADDED).extract().path(field);
  }

  @ParameterizedTest
  @MethodSource("table")
  void everybodyGetsWhatTheTableSays(final Row row) {
    gets("boris", row, row.stranger);
    gets("eve", row, row.ended);
    gets("leo", row, row.ended);
    gets("rita", row, row.reads);
    gets("adam", row, row.adds);
    // Otherwise a call with a mistake could be refused for that
    gets("anna", row, row.owner);
  }

  private void gets(final String person, final Row row, final int expected) {
    final var before = database.everything();
    final var answer = row.call.apply(member(person), anna).extract();

    assertThat(answer.statusCode()).as(person).isEqualTo(expected);
    if (expected == NOT_YOURS) {
      assertThat(answer.<String>path("code")).as(person).isEqualTo("CAR_NOT_YOURS");
    }
    if (expected == NOTHING) {
      assertThat(answer.<String>path("code")).as(person).isEqualTo("CAR_NOT_FOUND");
      final String nowhere = UUID.randomUUID().toString();
      final var unknown = row.call.apply(member(person), anna.withCar(nowhere)).extract();
      assertThat(unknown.statusCode()).isEqualTo(NOTHING);
      assertThat(refusal(answer, anna.car)).as(person).isEqualTo(refusal(unknown, nowhere));
    }
    if (expected >= 400) {
      assertThat(database.everything()).as(person).isEqualTo(before);
    }
  }

  /** The whole answer without the number of the request and the id of the car. */
  private static Map<String, Object> refusal(
      final ExtractableResponse<Response> answer, final String car) {
    final Map<String, Object> body = new HashMap<>(answer.<Map<String, Object>>path("$"));
    assertThat(body.remove("requestId")).isNotNull();
    body.replaceAll((_, value) -> value instanceof final String s ? s.replace(car, "ID") : value);
    return body;
  }

  @Test
  void everyOperationOfACarHasItsRow() {
    assertThat(withoutRow(ContractOperations.contract())).isEmpty();
    assertThat(operations()).isSubsetOf(ContractOperations.ofACar(ContractOperations.contract()));
    assertThat(operations()).hasSameSizeAs(TABLE);
  }

  /** The test of the test above. */
  @Test
  void anOperationThatIsAddedToTheContractIsMissedInTheTable() {
    final String more =
        """
        paths:
          /garage/v1/cars/{carId}/tyres:
            parameters: []
            get: { operationId: listTyres }
            post: { summary: Nobody gave it a name }
          /garage/v1/weather:
            get: { operationId: getWeather }
        """;
    final String grown =
        ContractOperations.contract().replaceFirst("(?m)^paths:\n", more.replace("$", "\\$"));

    assertThat(withoutRow(grown))
        .containsExactlyInAnyOrder("listTyres", "post /garage/v1/cars/{carId}/tyres");
  }

  private static Set<String> withoutRow(final String contract) {
    final Set<String> missing = new HashSet<>(ContractOperations.ofACar(contract));
    missing.removeAll(operations());
    return missing;
  }

  private static Set<String> operations() {
    return TABLE.stream().map(Row::operation).collect(Collectors.toSet());
  }

  @ParameterizedTest
  @ValueSource(strings = {"rita", "adam"})
  void whoeverHasTheCarReadsTheSameAsItsOwner(final String person) {
    final Stream<Function<RequestSpecification, ValidatableResponse>> readings =
        Stream.of(
            who -> listPapers(who, anna.car, ""),
            who -> listFills(who, anna.car, ""),
            who -> listExpenses(who, anna.car, ""),
            who -> askCosts(who, anna.car, ""));
    readings.forEach(
        reading -> assertThat(body(reading, person)).isNotEmpty().isEqualTo(body(reading, "anna")));
    listPapers(member(person), anna.car, "").body("papers.paperId", contains(anna.paper));
    listFills(member(person), anna.car, "").body("fills.fillId", contains(anna.fill));
    listExpenses(member(person), anna.car, "").body("expenses.expenseId", contains(anna.expense));

    final Map<String, Object> shown = body(who -> open(who, anna.car), person);
    final Map<String, Object> owners = body(who -> open(who, anna.car), "anna");
    assertThat(shown.remove("access")).isEqualTo("rita".equals(person) ? "READ" : "ADD");
    assertThat(owners.remove("access")).isEqualTo("OWNER");
    assertThat(shown).isEqualTo(owners).containsKeys("name", "plate", "photoId");
  }

  private static Map<String, Object> body(
      final Function<RequestSpecification, ValidatableResponse> reading, final String person) {
    return new HashMap<>(
        reading.apply(member(person)).statusCode(OK).extract().<Map<String, Object>>path("$"));
  }

  @Test
  void aSharingThatEndedIsInNoList() {
    for (final String person : List.of("eve", "leo", "boris")) {
      list(member(person)).body("cars", empty());
    }
    archive(member("anna"), anna.car).statusCode(OK);
    for (final String person : List.of("eve", "leo", "boris")) {
      listArchived(member(person)).body("cars", empty());
    }
  }

  @Test
  void anotherRightCountsFromTheNextRequestOn() {
    final String car = addedCar("anna", "click-0002");
    final String share = shared("anna", car, "ben", "READ").shareId();
    open(member("ben"), car).body("access", is("READ"));

    ShareSteps.change(member("anna"), car, share, details("Ben", "ADD")).statusCode(OK);

    open(member("ben"), car).body("access", is("ADD"));
    list(member("ben")).body("cars.access", contains("ADD"));
  }

  @Test
  void aCodeThatNobodyHasTakenOverOpensNothing() {
    final String car = addedCar("anna", "click-0002");
    made("anna", car, "Ben");

    open(member("ben"), car).statusCode(NOTHING);
    listPapers(member("ben"), car, "").statusCode(NOTHING);
    change(member("ben"), car, Map.of("name", "Old van")).statusCode(NOTHING);
    list(member("ben")).body("cars", empty());
  }

  @Test
  void noEventTellsOfSharingReadingAndEnding() {
    final String car = addedCar("anna", "click-0002");
    final var before = database.everything().get("events");

    final String share = shared("anna", car, "ben", "READ").shareId();
    ShareSteps.change(member("anna"), car, share, details("Ben", "ADD")).statusCode(OK);
    open(member("ben"), car).statusCode(OK);
    list(member("ben")).body("cars.carId", contains(car));
    askCosts(member("ben"), car, "").statusCode(OK);
    change(member("ben"), car, Map.of("name", "Old van")).statusCode(NOT_YOURS);
    leave(member("ben"), car).statusCode(DONE);
    end(member("anna"), car, shared("anna", car, "ben", "READ").shareId()).statusCode(DONE);

    assertThat(before).isNotEmpty();
    assertThat(database.everything().get("events")).isEqualTo(before);
  }
}
