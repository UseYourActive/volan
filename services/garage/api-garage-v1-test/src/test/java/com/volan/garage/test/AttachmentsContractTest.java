package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.is;

import com.volan.garage.generated.contract.garage.v1.model.Attachment;
import com.volan.garage.generated.contract.garage.v1.model.AttachmentKind;
import com.volan.garage.generated.contract.garage.v1.model.Expense;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseDetails;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseKind;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class AttachmentsContractTest {

  private static final String NAME = "Фактура 1.pdf";

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();
  private final UUID expense = addedExpense();

  @Test
  void anAttachmentHasEverythingTheContractPromises() {
    final UUID key = UUID.randomUUID();
    final byte[] file = Attachments.pdf(100_000);
    final Response answer = Attachments.add(anna, car, expense, key, NAME, file);

    final Attachment added = answer.then().statusCode(201).extract().as(Attachment.class);
    answer
        .then()
        .header("Location", endsWith(Attachments.path(car) + "/" + added.getAttachmentId()));
    assertThat(added)
        .isEqualTo(
            new Attachment()
                .attachmentId(added.getAttachmentId())
                .expenseId(expense)
                .kind(AttachmentKind.PDF)
                .name(NAME)
                .sizeBytes(file.length)
                .addedAt(added.getAddedAt()));
    assertThat(added.getAddedAt()).isNotNull();
    assertThat(Attachments.add(anna, car, expense, key, NAME, file).as(Attachment.class))
        .isEqualTo(added);
    assertThat(Attachments.page(anna, car, "?expenseId=" + expense).getAttachments())
        .containsExactly(added);

    final Response opened = Attachments.open(anna, car, added.getAttachmentId());
    opened
        .then()
        .statusCode(200)
        .header("Content-Type", is("application/pdf"))
        .header("X-Content-Type-Options", is("nosniff"))
        .header("Cache-Control", is("private, no-store"))
        .header("Content-Disposition", containsString("filename*=UTF-8''%D0%A4"));
    assertThat(opened.asByteArray()).isEqualTo(file);

    Attachments.delete(anna, car, added.getAttachmentId()).then().statusCode(204);
    assertThat(Attachments.page(anna, car, "").getAttachments()).isEmpty();
  }

  /** The service runs with the memory of its pod, and ends itself when that is not enough. */
  @Test
  void fiveFilesOfTenMegabytesAtTheSameTimeFitIntoTheMemory() {
    final byte[] large = Attachments.pdf(Attachments.MOST_BYTES);
    try (ExecutorService people = Executors.newFixedThreadPool(5)) {
      final List<CompletableFuture<Response>> uploads =
          IntStream.range(0, 5)
              .mapToObj(_ -> CompletableFuture.supplyAsync(() -> added(large), people))
              .toList();
      final List<CompletableFuture<byte[]>> downloads =
          uploads.stream()
              .map(CompletableFuture::join)
              .map(answer -> answer.then().statusCode(201).extract().as(Attachment.class))
              .map(
                  attachment ->
                      CompletableFuture.supplyAsync(
                          () ->
                              Attachments.open(anna, car, attachment.getAttachmentId())
                                  .asByteArray(),
                          people))
              .toList();
      assertThat(downloads).allSatisfy(file -> assertThat(file.join()).isEqualTo(large));
    }
    assertThat(Attachments.page(anna, car, "").getAttachments()).hasSize(5);
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final byte[] file = Attachments.pdf(100);
    final byte[] html = "<html></html>".getBytes(StandardCharsets.US_ASCII);
    final UUID nothing = UUID.randomUUID();

    assertProblem(Cars.nobody().get(Attachments.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(Attachments.path(car)), 403, "NOT_ALLOWED");
    assertProblem(Attachments.list(boris, car, ""), 404, "CAR_NOT_FOUND");
    assertProblem(Attachments.add(boris, car, expense, nothing, NAME, file), 404, "CAR_NOT_FOUND");
    assertProblem(
        Attachments.add(anna, car, nothing, nothing, NAME, file), 404, "EXPENSE_NOT_FOUND");
    assertProblem(Attachments.open(anna, car, nothing), 404, "ATTACHMENT_NOT_FOUND");
    assertProblem(added(html), 422, "FILE_KIND_NOT_ALLOWED");
    assertProblem(added(Attachments.pdf(Attachments.MOST_BYTES + 1)), 413, "TOO_LARGE");
    for (int i = 0; i < 5; i++) {
      added(file).then().statusCode(201);
    }
    assertProblem(added(file), 409, "TOO_MANY_ATTACHMENTS");
    Cars.archive(anna, car).then().statusCode(200);
    assertProblem(added(file), 409, "CAR_ARCHIVED");
  }

  private Response added(final byte[] file) {
    return Attachments.add(anna, car, expense, UUID.randomUUID(), NAME, file);
  }

  private UUID addedExpense() {
    final ExpenseDetails repair =
        new ExpenseDetails()
            .kind(ExpenseKind.REPAIR)
            .spentOn(LocalDate.of(2026, 5, 2))
            .totalCents(18_000)
            .title("Made-up work");
    return Expenses.add(anna, car, UUID.randomUUID(), repair)
        .then()
        .statusCode(201)
        .extract()
        .as(Expense.class)
        .getExpenseId();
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
