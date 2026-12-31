package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.Map;

/** What people do with the papers of their cars in the tests, in their words. */
public final class PaperSteps {

  private PaperSteps() {}

  public static String papersOf(final Object carId) {
    return CARS + "/" + carId + "/papers";
  }

  /** Without price and note; tests say what is different with {@link FillSteps#but}. */
  public static Map<String, Object> paper(
      final String kind, final String from, final String until) {
    return Map.of("kind", kind, "validFrom", from, "validUntil", until);
  }

  /** Everything that only this kind has, by the name of its object in the contract. */
  public static Map.Entry<String, Map<String, Object>> allOf(final String kind) {
    return switch (kind) {
      case "INSURANCE" ->
          Map.entry(
              "insurance", Map.of("insurer", "Example Insurance", "policyNumber", "EXAMPLE-0001"));
      case "INSPECTION" ->
          Map.entry(
              "inspection",
              Map.of("result", "PASSED", "odometerKm", 123_456, "station", "Example Station"));
      case "VIGNETTE" -> Map.entry("vignette", Map.of("sort", "DAY", "startsAt", "09:30"));
      case "TAX" -> Map.entry("tax", Map.of("year", 2026));
      default -> throw new IllegalArgumentException(kind);
    };
  }

  public static ValidatableResponse addPaper(
      final RequestSpecification who,
      final Object carId,
      final String key,
      final Map<String, ?> paper) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body(paper)
        .post(papersOf(carId))
        .then();
  }

  public static ValidatableResponse changePaper(
      final RequestSpecification who,
      final Object carId,
      final Object paperId,
      final Map<String, ?> paper) {
    return who.contentType(ContentType.JSON)
        .body(paper)
        .put(papersOf(carId) + "/" + paperId)
        .then();
  }

  public static ValidatableResponse deletePaper(
      final RequestSpecification who, final Object carId, final Object paperId) {
    return who.delete(papersOf(carId) + "/" + paperId).then();
  }

  public static ValidatableResponse listPapers(
      final RequestSpecification who, final Object carId, final String query) {
    return who.get(papersOf(carId) + query).then();
  }
}
