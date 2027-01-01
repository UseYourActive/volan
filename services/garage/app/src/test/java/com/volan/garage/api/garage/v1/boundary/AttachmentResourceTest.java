package com.volan.garage.api.garage.v1.boundary;

import static com.volan.garage.testing.AttachmentSteps.MOST_BYTES;
import static com.volan.garage.testing.AttachmentSteps.attach;
import static com.volan.garage.testing.AttachmentSteps.attachmentsOf;
import static com.volan.garage.testing.AttachmentSteps.deleteAttachment;
import static com.volan.garage.testing.AttachmentSteps.jpeg;
import static com.volan.garage.testing.AttachmentSteps.listAttachments;
import static com.volan.garage.testing.AttachmentSteps.named;
import static com.volan.garage.testing.AttachmentSteps.openAttachment;
import static com.volan.garage.testing.AttachmentSteps.pdf;
import static com.volan.garage.testing.AttachmentSteps.png;
import static com.volan.garage.testing.CarSteps.addedCar;
import static com.volan.garage.testing.CarSteps.archive;
import static com.volan.garage.testing.CarSteps.member;
import static com.volan.garage.testing.ExpenseSteps.addExpense;
import static com.volan.garage.testing.ExpenseSteps.deleteExpense;
import static com.volan.garage.testing.ExpenseSteps.expense;
import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;

import com.volan.commons.test.TestIdentity;
import com.volan.garage.bm.attachment.control.AttachmentsConfig;
import com.volan.garage.bm.attachment.control.ContentPlacesBA;
import com.volan.garage.testing.Database;
import com.volan.garage.testing.FillSteps;
import com.volan.garage.testing.LogLines;
import com.volan.garage.testing.PaperSteps;
import io.quarkus.test.common.WithTestResource;
import io.quarkus.test.junit.QuarkusMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.RestAssured;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.IntFunction;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole service, with a real PostgreSQL, the real scripts and signed tokens. */
@QuarkusTest
@WithTestResource(TestIdentity.class)
class AttachmentResourceTest {

  /** One second before midnight in Bulgaria. */
  private static final Instant LATE_ON_NEW_YEARS_EVE = Instant.parse("2026-12-31T21:59:59Z");

  private static final byte[] BILL = pdf(2_000);

  @Inject Database database;
  @Inject ContentPlacesBA places;
  @Inject AttachmentsConfig config;

  private String car;
  private String expense;

  @BeforeEach
  void startFresh() {
    database.clean();
    QuarkusMock.installMockForType(Clock.fixed(LATE_ON_NEW_YEARS_EVE, ZoneOffset.UTC), Clock.class);
    car = addedCar("anna", "click-0001");
    expense = ofExpense("anna", car);
  }

  private static String ofExpense(final String who, final Object carId) {
    final String id =
        addExpense(
                member(who), carId, UUID.randomUUID().toString(), expense("REPAIR", "2026-05-02"))
            .statusCode(201)
            .extract()
            .path("expenseId");
    return "expenseId=" + id;
  }

  private String ofPaper() {
    final String id =
        PaperSteps.addPaper(
                member("anna"),
                car,
                UUID.randomUUID().toString(),
                PaperSteps.paper("INSURANCE", "2026-04-01", "2027-03-31"))
            .statusCode(201)
            .extract()
            .path("paperId");
    return "paperId=" + id;
  }

  private String ofFill() {
    final String id =
        FillSteps.note(
                member("anna"),
                car,
                UUID.randomUUID().toString(),
                FillSteps.full("2026-05-02", 1_000, 40_000))
            .statusCode(201)
            .extract()
            .path("fillId");
    return "fillId=" + id;
  }

  private static UUID idIn(final String entry) {
    return UUID.fromString(entry.substring(entry.indexOf('=') + 1));
  }

  /** Added by anna to her expense. */
  private String added(final byte[] file) {
    return attach(member("anna"), car, expense, file)
        .statusCode(201)
        .extract()
        .path("attachmentId");
  }

  private byte[] opened(final Object attachment) {
    return openAttachment(member("anna"), car, attachment).statusCode(200).extract().asByteArray();
  }

  private List<Object> shownIds(final String query) {
    return listAttachments(member("anna"), car, query)
        .statusCode(200)
        .extract()
        .path("attachments.attachmentId");
  }

  private static byte[] fileOf(final String kind, final int size) {
    return switch (kind) {
      case "JPEG" -> jpeg(size);
      case "PNG" -> png(size);
      default -> pdf(size);
    };
  }

  @ParameterizedTest
  @CsvSource({
    "JPEG, image/jpeg, jpeg-2026-12-31.jpg",
    "PNG, image/png, png-2026-12-31.png",
    "PDF, application/pdf, pdf-2026-12-31.pdf"
  })
  void aFileComesBackByteForByteAsWhatItIs(
      final String kind, final String type, final String name) {
    final byte[] file = fileOf(kind, 100_000);

    final ValidatableResponse answer = attach(member("anna"), car, expense, file).statusCode(201);

    final Map<String, Object> attachment = answer.extract().path("$");
    final Object id = attachment.get("attachmentId");
    answer.header("Location", endsWith(attachmentsOf(car) + "/" + id));
    assertThat(attachment)
        .isEqualTo(
            Map.of(
                "attachmentId",
                id,
                "expenseId",
                idIn(expense).toString(),
                "kind",
                kind,
                "name",
                name,
                "sizeBytes",
                100_000,
                "addedAt",
                "2026-12-31T21:59:59Z"));
    listAttachments(member("anna"), car, "").body("attachments", contains(attachment));
    final ValidatableResponse opened =
        openAttachment(member("anna"), car, id)
            .statusCode(200)
            .header("Content-Type", is(type))
            .header("X-Content-Type-Options", is("nosniff"))
            .header("Cache-Control", is("private, no-store"))
            .header("X-Request-Id", notNullValue())
            .header(
                "Content-Disposition",
                is("attachment; filename=\"" + name + "\"; filename*=UTF-8''" + name));
    assertThat(opened.extract().asByteArray()).isEqualTo(file);
  }

  @Test
  void aFileBelongsToAPaperAFillOrAnExpenseAndIsFoundByIt() {
    final List<String> entries = List.of(ofPaper(), ofFill(), expense);
    for (final String entry : entries) {
      attach(member("anna"), car, entry, BILL)
          .statusCode(201)
          .body(entry.substring(0, entry.indexOf('=')), is(idIn(entry).toString()));
    }

    for (final String entry : entries) {
      listAttachments(member("anna"), car, "?" + entry)
          .statusCode(200)
          .body("attachments", hasSize(1))
          .body(
              "attachments[0]." + entry.substring(0, entry.indexOf('=')),
              is(idIn(entry).toString()));
    }
    assertThat(shownIds("")).hasSize(3);
  }

  @Test
  void theListIsNewestFirstInPages() {
    final List<Object> newestFirst = new ArrayList<>();
    for (int i = 0; i < 3; i++) {
      newestFirst.addFirst(added(BILL));
    }

    final var first = listAttachments(member("anna"), car, "?size=2").statusCode(200);
    assertThat(first.extract().<List<Object>>path("attachments.attachmentId"))
        .isEqualTo(newestFirst.subList(0, 2));
    listAttachments(member("anna"), car, "?size=2&after=" + first.extract().path("nextAfter"))
        .statusCode(200)
        .body("attachments.attachmentId", contains(newestFirst.get(2)))
        .body("$", not(hasKey("nextAfter")));
  }

  @ParameterizedTest
  @ValueSource(strings = {"size=0", "size=101", "after=0", "paperId=1", "expenseId=1"})
  void aListThatCannotBeIsRefused(final String query) {
    listAttachments(member("anna"), car, "?" + query)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"));
  }

  @Test
  void aStrangerCannotListAttachments() {
    added(BILL);
    final String his = addedCar("boris", "click-0001");
    final String nothing = "expenseId=" + UUID.randomUUID();

    for (final Object unknown : List.of(car, UUID.randomUUID())) {
      for (final String query : List.of("", "?" + expense, "?" + nothing)) {
        listAttachments(member("boris"), unknown, query)
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"));
      }
    }
    for (final String entry : List.of(expense, nothing)) {
      listAttachments(member("boris"), his, "?" + entry)
          .statusCode(404)
          .body("code", is("EXPENSE_NOT_FOUND"));
    }
    listAttachments(member("boris"), his, "").statusCode(200).body("attachments", hasSize(0));
  }

  @Test
  void aStrangerCannotAddAnAttachment() {
    final String his = addedCar("boris", "click-0001");
    final var before = database.attachments();

    for (final String entry : List.of(expense, "expenseId=" + UUID.randomUUID())) {
      for (final Object unknown : List.of(car, UUID.randomUUID())) {
        // Also a file that is refused: the car is asked first
        for (final byte[] file : List.of(BILL, new byte[10])) {
          attach(member("boris"), unknown, entry, file)
              .statusCode(404)
              .body("code", is("CAR_NOT_FOUND"));
        }
      }
      attach(member("boris"), his, entry, BILL)
          .statusCode(404)
          .body("code", is("EXPENSE_NOT_FOUND"));
    }
    assertThat(database.attachments()).isEqualTo(before).isEmpty();
  }

  @Test
  void aStrangerCannotOpenOrDeleteAnAttachment() {
    final String hers = added(BILL);
    final String his = addedCar("boris", "click-0001");
    final var before = database.attachments();

    for (final Object attachment : List.of(hers, UUID.randomUUID())) {
      for (final Object unknown : List.of(car, UUID.randomUUID())) {
        openAttachment(member("boris"), unknown, attachment)
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"));
        deleteAttachment(member("boris"), unknown, attachment)
            .statusCode(404)
            .body("code", is("CAR_NOT_FOUND"));
      }
      openAttachment(member("boris"), his, attachment)
          .statusCode(404)
          .body("code", is("ATTACHMENT_NOT_FOUND"));
      deleteAttachment(member("boris"), his, attachment)
          .statusCode(404)
          .body("code", is("ATTACHMENT_NOT_FOUND"));
    }
    assertThat(database.attachments()).isEqualTo(before);
  }

  @Test
  void everyPathIsClosedWithoutAToken() {
    everyOperationAnswers(401, null);
  }

  @ParameterizedTest
  @ValueSource(strings = {"customer", "support"})
  void onlyAMemberHasAttachments(final String role) {
    everyOperationAnswers(403, TestIdentity.token("anna", role));
  }

  private void everyOperationAnswers(final int status, final String token) {
    final String attachment = added(BILL);
    final var before = database.attachments();

    listAttachments(with(token), car, "").statusCode(status);
    attach(with(token), car, expense, BILL).statusCode(status);
    openAttachment(with(token), car, attachment).statusCode(status);
    deleteAttachment(with(token), car, attachment).statusCode(status);

    assertThat(database.attachments()).isEqualTo(before);
  }

  private static RequestSpecification with(final String token) {
    return token == null ? given() : given().auth().oauth2(token);
  }

  @ParameterizedTest
  @ValueSource(strings = {"<html><script>alert(1)</script></html>", "", "GIF89a", " %PDF-1.7"})
  void whatIsNoPhotoAndNoPdfIsRefusedWhateverItIsCalled(final String content) {
    attach(
            named(member("anna"), "bill.pdf"),
            car,
            expense,
            content.getBytes(StandardCharsets.UTF_8))
        .statusCode(422)
        .body("code", is("FILE_KIND_NOT_ALLOWED"));

    assertThat(database.attachments()).isEmpty();
  }

  @Test
  void tenMegabytesAreKeptAndOneByteMoreIsNot() {
    final byte[] most = jpeg(MOST_BYTES);

    assertThat(opened(added(most))).isEqualTo(most);
    attach(member("anna"), car, expense, jpeg(MOST_BYTES + 1))
        .statusCode(413)
        .body("code", is("TOO_LARGE"));

    assertThat(database.attachments()).hasSize(1);
  }

  @Test
  void theSixthFileOfAnEntryIsRefused() {
    final String other = ofPaper();
    for (int i = 0; i < 4; i++) {
      added(BILL);
    }
    final String fifth =
        attach(member("anna"), car, expense, "click-0005", BILL)
            .statusCode(201)
            .extract()
            .path("attachmentId");

    attach(member("anna"), car, expense, BILL)
        .statusCode(409)
        .body("code", is("TOO_MANY_ATTACHMENTS"));
    // A repeated click is no sixth file
    attach(member("anna"), car, expense, "click-0005", BILL)
        .statusCode(201)
        .body("attachmentId", is(fifth));

    assertThat(database.attachments()).hasSize(5);
    attach(member("anna"), car, other, BILL).statusCode(201);
    deleteAttachment(member("anna"), car, fifth).statusCode(204);
    added(BILL);
  }

  @Test
  void ofTwoFilesAtTheSameMomentOnlyTheFifthIsKept() {
    for (int i = 0; i < 4; i++) {
      added(BILL);
    }

    final List<Integer> statuses =
        atOnce(2, _ -> attach(member("anna"), car, expense, BILL).extract().statusCode());

    assertThat(statuses).containsExactlyInAnyOrder(201, 409);
    assertThat(database.attachments()).hasSize(5);
  }

  @Test
  void fiveFilesOfTenMegabytesComeAndGoAtTheSameTime() {
    final byte[] large = png(MOST_BYTES);

    final List<String> ids = atOnce(5, _ -> added(large));

    assertThat(ids).doesNotHaveDuplicates();
    assertThat(atOnce(5, i -> opened(ids.get(i)))).allSatisfy(f -> assertThat(f).isEqualTo(large));
  }

  private static <T> List<T> atOnce(final int howMany, final IntFunction<T> work) {
    final CyclicBarrier start = new CyclicBarrier(howMany);
    try (ExecutorService people = Executors.newFixedThreadPool(howMany)) {
      return IntStream.range(0, howMany)
          .mapToObj(
              i ->
                  CompletableFuture.supplyAsync(
                      () -> {
                        await(start);
                        return work.apply(i);
                      },
                      people))
          .toList()
          .stream()
          .map(CompletableFuture::join)
          .toList();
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
  void whileAllPlacesAreTakenAFileIsToldToComeBack() {
    final String attachment = added(BILL);
    final List<Runnable> taken = allPlaces();
    try {
      final List<ValidatableResponse> answers =
          atOnce(
              2,
              i ->
                  i == 0
                      ? attach(member("anna"), car, expense, BILL)
                      : openAttachment(member("anna"), car, attachment));
      for (final ValidatableResponse answer : answers) {
        answer
            .statusCode(503)
            .header("Retry-After", notNullValue())
            .body("code", is("SYSTEM_UNAVAILABLE"));
      }
      // Without a file nobody waits
      assertThat(shownIds("")).containsExactly(attachment);
    } finally {
      taken.forEach(Runnable::run);
    }
  }

  @Test
  void aPlaceIsGivenBackAlsoAfterARefusalOrAFault() {
    final String attachment = added(BILL);
    for (int i = 0; i < 6; i++) {
      opened(attachment);
      attach(member("anna"), car, expense, new byte[1]).statusCode(422);
    }
    database.whileNoAttachmentCanBeSaved(
        () -> attach(member("anna"), car, expense, BILL).statusCode(500));

    allPlacesAreFree();
  }

  /** Each of these would wait for a missing place and then fail. */
  private void allPlacesAreFree() {
    final List<Runnable> taken = allPlaces();
    taken.forEach(Runnable::run);
    assertThat(taken).hasSize(config.atOnce());
  }

  private List<Runnable> allPlaces() {
    return IntStream.range(0, config.atOnce()).mapToObj(_ -> places.take()).toList();
  }

  /** The connection is closed before there is a place, so no answer ends that could free it. */
  @ParameterizedTest
  @ValueSource(strings = {"GET", "POST"})
  void whoHangsUpWhileWaitingTakesNoPlaceAway(final String method) throws Exception {
    final String attachment = added(BILL);
    final List<Runnable> taken = allPlaces();
    try {
      final List<Socket> callers = new ArrayList<>();
      for (int i = 0; i < config.atOnce(); i++) {
        callers.add(
            "GET".equals(method)
                ? calling("GET", attachmentsOf(car) + "/" + attachment, 0)
                : calling("POST", attachmentsOf(car) + "?" + expense, BILL.length));
      }
      // Long enough to reach the queue, and shorter than one waits there
      Thread.sleep(1_000);
      for (final Socket caller : callers) {
        caller.close();
      }
      Thread.sleep(500);
    } finally {
      taken.forEach(Runnable::run);
    }
    // Whoever waited has had a place by now
    Thread.sleep(500);

    allPlacesAreFree();
    assertThat(opened(attachment)).isEqualTo(BILL);
    added(BILL);
  }

  /** A caller that can hang up, which the usual client of the tests cannot. */
  private static Socket calling(final String method, final String path, final int announced)
      throws IOException {
    final Socket socket = new Socket("localhost", RestAssured.port);
    final String head =
        """
        %s %s HTTP/1.1
        Host: localhost
        Authorization: Bearer %s
        Idempotency-Key: %s
        Content-Length: %d

        """
            .formatted(
                method, path, TestIdentity.token("anna", "member"), UUID.randomUUID(), announced);
    socket.getOutputStream().write(head.replace("\n", "\r\n").getBytes(StandardCharsets.US_ASCII));
    return socket;
  }

  @Test
  void aFileBelongsToExactlyOneEntry() {
    final String paper = ofPaper();
    final String fill = ofFill();

    for (final String entry :
        List.of("", paper + "&" + fill, paper + "&" + expense, fill + "&" + expense, "fillId=1")) {
      attach(member("anna"), car, entry, BILL).statusCode(400).body("code", is("INVALID_REQUEST"));
    }
    listAttachments(member("anna"), car, "?" + paper + "&" + fill)
        .statusCode(400)
        .body("code", is("INVALID_REQUEST"));
    assertThat(database.attachments()).isEmpty();
  }

  @Test
  void alsoTheTableRefusesAFileOfTwoEntries() {
    final UUID carId = UUID.fromString(car);
    final UUID paper = idIn(ofPaper());
    final UUID spent = idIn(expense);

    assertThatThrownBy(() -> database.insertAttachmentOfTwo(carId, paper, spent))
        .hasMessageContaining("ck_t_attachment_one_entry");
  }

  @Test
  void anEntryOfAnotherOwnCarIsNotThere() {
    final String other = addedCar("anna", "click-0002");
    for (final String entry : List.of(ofPaper(), ofFill(), expense)) {
      final String code =
          entry.substring(0, entry.indexOf("Id")).toUpperCase(Locale.ROOT) + "_NOT_FOUND";
      attach(member("anna"), other, entry, BILL).statusCode(404).body("code", is(code));
      listAttachments(member("anna"), other, "?" + entry).statusCode(404).body("code", is(code));
    }
    assertThat(database.attachments()).isEmpty();
  }

  @Test
  void anAttachmentOfAnotherOwnCarIsNotThere() {
    final String other = addedCar("anna", "click-0002");
    final String attachment = added(BILL);

    openAttachment(member("anna"), other, attachment).statusCode(404);
    deleteAttachment(member("anna"), other, attachment).statusCode(404);

    assertThat(database.attachments()).hasSize(1);
  }

  @Test
  void whatIsDeletedTakesItsFilesAlong() {
    final String paper = ofPaper();
    final String fill = ofFill();
    added(BILL);
    added(jpeg(100));
    attach(member("anna"), car, paper, BILL).statusCode(201);
    attach(member("anna"), car, fill, BILL).statusCode(201);

    deleteExpense(member("anna"), car, idIn(expense)).statusCode(204);
    assertThat(database.attachments())
        .extracting(row -> row.get("expense_id"))
        .containsExactly(null, null);
    PaperSteps.deletePaper(member("anna"), car, idIn(paper)).statusCode(204);
    assertThat(database.attachments()).hasSize(1);
    FillSteps.deleteFill(member("anna"), car, idIn(fill)).statusCode(204);
    assertThat(database.attachments()).isEmpty();
  }

  @Test
  void aDeletedAttachmentIsGone() {
    final String kept = added(BILL);
    final String deleted = added(BILL);

    deleteAttachment(member("anna"), car, deleted).statusCode(204);

    assertThat(shownIds("")).containsExactly(kept);
    assertThat(database.attachments()).hasSize(1);
    openAttachment(member("anna"), car, deleted)
        .statusCode(404)
        .body("code", is("ATTACHMENT_NOT_FOUND"));
    deleteAttachment(member("anna"), car, deleted)
        .statusCode(404)
        .body("code", is("ATTACHMENT_NOT_FOUND"));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "../../a\"b\";\r\nSet-Cookie: x=1\r\n\r\n.pdf",
        "..\\..\\a\"b\";\r\nSet-Cookie: x=1\r\n\r\n.pdf"
      })
  void aNameCannotBreakTheHeader(final String name) {
    final ValidatableResponse added =
        attach(named(member("anna"), name), car, expense, BILL).statusCode(201);

    added.body("name", is("a\"b\";Set-Cookie: x=1.pdf"));
    openAttachment(member("anna"), car, added.extract().path("attachmentId"))
        .statusCode(200)
        .header("Set-Cookie", is((String) null))
        .header(
            "Content-Disposition",
            is(
                "attachment; filename=\"a_b__Set-Cookie_ x_1.pdf\";"
                    + " filename*=UTF-8''a%22b%22%3BSet-Cookie%3A%20x%3D1.pdf"));
  }

  @Test
  void cyrillicLettersArrive() {
    final String name = "Гражданска отговорност *2026.pdf";
    final ValidatableResponse added =
        attach(named(member("anna"), name), car, expense, BILL).statusCode(201);

    added.body("name", is(name));
    listAttachments(member("anna"), car, "").body("attachments.name", contains(name));
    final String header =
        openAttachment(member("anna"), car, added.extract().path("attachmentId"))
            .extract()
            .header("Content-Disposition");
    final String encoded = header.substring(header.indexOf("''") + 2);
    assertThat(encoded).matches("[A-Za-z0-9%._-]+");
    assertThat(URLDecoder.decode(encoded, StandardCharsets.UTF_8)).isEqualTo(name);
  }

  @Test
  void aNameThatIsTooLongOrNotEncodedIsRefused() {
    attach(named(member("anna"), "ж".repeat(100)), car, expense, BILL).statusCode(201);

    for (final RequestSpecification who :
        List.of(
            named(member("anna"), "ж".repeat(101)),
            named(member("anna"), "a".repeat(1_201)),
            member("anna").header("Attachment-Name", "100%"),
            member("anna").header("Attachment-Name", "%FF"))) {
      attach(who, car, expense, BILL).statusCode(400).body("code", is("INVALID_REQUEST"));
    }
    assertThat(database.attachments()).hasSize(1);
  }

  @Test
  void aRepeatedClickIsOneAttachment() {
    final List<String> ids =
        atOnce(
            5,
            _ ->
                attach(named(member("anna"), "a.pdf"), car, expense, "click-0001", BILL)
                    .statusCode(201)
                    .extract()
                    .path("attachmentId"));

    assertThat(ids).containsOnly(ids.getFirst());
    assertThat(database.attachments()).hasSize(1);
  }

  @Test
  void aKeyUsedForAnotherFileNameOrEntryIsAConflict() {
    attach(named(member("anna"), "a.pdf"), car, expense, "click-0001", BILL).statusCode(201);
    final byte[] sameSize = BILL.clone();
    sameSize[1_000]++;

    for (final ValidatableResponse answer :
        List.of(
            attach(named(member("anna"), "a.pdf"), car, expense, "click-0001", sameSize),
            attach(named(member("anna"), "b.pdf"), car, expense, "click-0001", BILL),
            attach(member("anna"), car, expense, "click-0001", BILL),
            attach(named(member("anna"), "a.pdf"), car, ofPaper(), "click-0001", BILL))) {
      answer.statusCode(409).body("code", is("IDEMPOTENCY_KEY_REUSED"));
    }
    assertThat(database.attachments()).hasSize(1);
  }

  @Test
  void theAttachmentsOfAnArchivedCarAreShownAndNotChanged() {
    final String attachment = added(BILL);
    archive(member("anna"), car).statusCode(200);
    final var before = database.attachments();

    attach(member("anna"), car, expense, BILL).statusCode(409).body("code", is("CAR_ARCHIVED"));
    deleteAttachment(member("anna"), car, attachment)
        .statusCode(409)
        .body("code", is("CAR_ARCHIVED"));

    assertThat(database.attachments()).isEqualTo(before);
    assertThat(shownIds("")).containsExactly(attachment);
    assertThat(opened(attachment)).isEqualTo(BILL);
  }

  @Test
  void neitherNameNorContentIsInTheLogAlsoNotAfterAFault() {
    final String secret = "made-up-secret-of-the-glovebox";
    final byte[] file = ("%PDF-" + secret).getBytes(StandardCharsets.UTF_8);
    final byte[] html = ("<html>" + secret).getBytes(StandardCharsets.UTF_8);
    try (LogLines log = new LogLines()) {
      final String attachment =
          attach(named(member("anna"), secret), car, expense, "click-0001", file)
              .statusCode(201)
              .extract()
              .path("attachmentId");
      shownIds("");
      opened(attachment);
      attach(named(member("anna"), secret + "2"), car, expense, "click-0001", file).statusCode(409);
      attach(named(member("anna"), secret), car, expense, html).statusCode(422);
      attach(named(member("anna"), secret.repeat(4)), car, expense, file).statusCode(400);
      attach(member("anna").header("Attachment-Name", secret + "%"), car, expense, file)
          .statusCode(400);
      attach(named(member("anna"), secret), car, "", file).statusCode(400);
      attach(named(member("boris"), secret), car, expense, file).statusCode(404);
      database.whileNoAttachmentCanBeSaved(
          () -> attach(named(member("anna"), secret), car, expense, file).statusCode(500));
      deleteAttachment(member("anna"), car, attachment).statusCode(204);

      // The fault itself was heard, with what the database said
      assertThat(log.text())
          .contains("Attachment " + attachment, "Unexpected fault", "no_attachment_can_be_saved")
          .doesNotContain(secret)
          .doesNotContain(java.util.HexFormat.of().formatHex(secret.getBytes()));
    }
  }

  @Test
  void aListOfAHundredDoesNotReadTheContent() {
    database.insertAttachments(UUID.fromString(car), 100);

    final Database.Work work =
        database.watch(
            () ->
                listAttachments(member("anna"), car, "?size=100")
                    .statusCode(200)
                    .body("attachments", hasSize(100)));

    final List<String> ofAttachments =
        work.statements().stream().filter(sql -> sql.contains("t_attachment")).toList();
    assertThat(ofAttachments).hasSize(1);
    assertThat(ofAttachments.getFirst())
        .contains("\"size_bytes\"")
        .doesNotContain("\"content\"")
        .doesNotContain("*");
  }
}
