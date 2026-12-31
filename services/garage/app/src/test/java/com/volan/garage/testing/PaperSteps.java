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
