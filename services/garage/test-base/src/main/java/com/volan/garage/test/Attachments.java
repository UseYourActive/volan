package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.AttachmentPage;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.UUID;

/** What members do with the files of a car, as a client of the running service does it. */
public final class Attachments {

  /** 10 MB, the most a file can have. */
  public static final int MOST_BYTES = 10_485_760;

  private Attachments() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/attachments";
  }

  /** It only begins like a PDF; more is not looked at. */
  public static byte[] pdf(final int size) {
    return Arrays.copyOf("%PDF-1.7 made up".getBytes(StandardCharsets.US_ASCII), size);
  }

  public static Response add(
      final String member,
      final UUID carId,
      final UUID expenseId,
      final UUID key,
      final String name,
      final byte[] file) {
    return Cars.member(member)
        .contentType(ContentType.BINARY)
        .header("Idempotency-Key", key.toString())
        .header(
            "Attachment-Name", URLEncoder.encode(name, StandardCharsets.UTF_8).replace("+", "%20"))
        .queryParam("expenseId", expenseId)
        .body(file)
        .post(path(carId));
  }

  public static Response open(final String member, final UUID carId, final UUID attachmentId) {
    return Cars.member(member).get(path(carId) + "/" + attachmentId);
  }

  public static Response delete(final String member, final UUID carId, final UUID attachmentId) {
    return Cars.member(member).delete(path(carId) + "/" + attachmentId);
  }

  public static Response list(final String member, final UUID carId, final String query) {
    return Cars.member(member).get(path(carId) + query);
  }

  public static AttachmentPage page(final String member, final UUID carId, final String query) {
    return list(member, carId, query).then().statusCode(200).extract().as(AttachmentPage.class);
  }
}
