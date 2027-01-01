package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.PaperDetails;
import com.volan.garage.generated.contract.garage.v1.model.PaperPage;
import com.volan.garage.generated.contract.garage.v1.model.PaymentState;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.UUID;

/** What members do with the papers of a car, as a client of the running service does it. */
public final class Papers {

  private Papers() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/papers";
  }

  public static Response add(
      final String name, final UUID carId, final UUID key, final PaperDetails paper) {
    return Cars.member(name)
        .header("Idempotency-Key", key.toString())
        .body(paper)
        .post(path(carId));
  }

  public static Response change(
      final String name, final UUID carId, final UUID paperId, final PaperDetails paper) {
    return Cars.member(name).body(paper).put(path(carId) + "/" + paperId);
  }

  public static Response markPart(
      final String name,
      final UUID carId,
      final UUID paperId,
      final LocalDate dueOn,
      final boolean paid) {
    return Cars.member(name)
        .body(new PaymentState().paid(paid))
        .put(path(carId) + "/" + paperId + "/payments/" + dueOn);
  }

  public static Response delete(final String name, final UUID carId, final UUID paperId) {
    return Cars.member(name).delete(path(carId) + "/" + paperId);
  }

  public static Response list(final String name, final UUID carId, final String query) {
    return Cars.member(name).get(path(carId) + query);
  }

  public static PaperPage page(final String name, final UUID carId, final String query) {
    return list(name, carId, query).then().statusCode(200).extract().as(PaperPage.class);
  }
}
