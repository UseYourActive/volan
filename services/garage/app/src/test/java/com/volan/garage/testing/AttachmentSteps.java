package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.config.EncoderConfig;
import io.restassured.config.RestAssuredConfig;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.UUID;

/** What people do with the files of their papers, fills and expenses, in their words. */
public final class AttachmentSteps {

  /** 10 MB, the most a file can have. */
  public static final int MOST_BYTES = 10_485_760;

  private AttachmentSteps() {}

  public static String attachmentsOf(final Object carId) {
    return CARS + "/" + carId + "/attachments";
  }

  public static byte[] jpeg(final int size) {
    return file("ffd8ff", size);
  }

  public static byte[] png(final int size) {
    return file("89504e470d0a1a0a", size);
  }

  public static byte[] pdf(final int size) {
    return file("255044462d", size);
  }

  /** Begins as its kind does, and then has every byte there is, again and again. */
  private static byte[] file(final String begin, final int size) {
    final byte[] first = HexFormat.of().parseHex(begin);
    final byte[] file = Arrays.copyOf(first, size);
    for (int i = first.length; i < size; i++) {
      file[i] = (byte) (i * 31 + i / 256);
    }
    return file;
  }

  /**
   * @param entry such as expenseId=…, or empty
   */
  public static ValidatableResponse attach(
      final RequestSpecification who, final Object carId, final String entry, final byte[] file) {
    return attach(who, carId, entry, UUID.randomUUID().toString(), file);
  }

  public static ValidatableResponse attach(
      final RequestSpecification who,
      final Object carId,
      final String entry,
      final String key,
      final byte[] file) {
    return who.config(
            RestAssuredConfig.config()
                .encoderConfig(
                    EncoderConfig.encoderConfig()
                        .appendDefaultContentCharsetToContentTypeIfUndefined(false)))
        .contentType("application/pdf")
        .header("Idempotency-Key", key)
        .body(file)
        .post(attachmentsOf(carId) + (entry.isEmpty() ? "" : "?" + entry))
        .then();
  }

  /** As encodeURIComponent does it. */
  public static RequestSpecification named(final RequestSpecification who, final String name) {
    return who.header(
        "Attachment-Name", URLEncoder.encode(name, StandardCharsets.UTF_8).replace("+", "%20"));
  }

  public static ValidatableResponse listAttachments(
      final RequestSpecification who, final Object carId, final String query) {
    return who.get(attachmentsOf(carId) + query).then();
  }

  public static ValidatableResponse openAttachment(
      final RequestSpecification who, final Object carId, final Object attachmentId) {
    return who.get(attachmentsOf(carId) + "/" + attachmentId).then();
  }

  public static ValidatableResponse deleteAttachment(
      final RequestSpecification who, final Object carId, final Object attachmentId) {
    return who.delete(attachmentsOf(carId) + "/" + attachmentId).then();
  }
}
