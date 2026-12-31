package com.volan.garage.test;

import com.volan.garage.generated.contract.garage.v1.model.ExpenseDetails;
import com.volan.garage.generated.contract.garage.v1.model.ExpensePage;
import io.restassured.response.Response;
import java.util.UUID;

/** What members do with the expenses of a car, as a client of the running service does it. */
public final class Expenses {

  private Expenses() {}

  public static String path(final UUID carId) {
    return Cars.PATH + "/" + carId + "/expenses";
  }

  public static Response add(
      final String name, final UUID carId, final UUID key, final ExpenseDetails expense) {
    return Cars.member(name)
        .header("Idempotency-Key", key.toString())
        .body(expense)
        .post(path(carId));
  }

  public static Response change(
      final String name, final UUID carId, final UUID expenseId, final ExpenseDetails expense) {
    return Cars.member(name).body(expense).put(path(carId) + "/" + expenseId);
  }

  public static Response delete(final String name, final UUID carId, final UUID expenseId) {
    return Cars.member(name).delete(path(carId) + "/" + expenseId);
  }

  public static Response list(final String name, final UUID carId, final String query) {
    return Cars.member(name).get(path(carId) + query);
  }

  public static ExpensePage page(final String name, final UUID carId, final String query) {
    return list(name, carId, query).then().statusCode(200).extract().as(ExpensePage.class);
  }
}
