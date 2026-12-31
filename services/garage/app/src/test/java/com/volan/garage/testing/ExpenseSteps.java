package com.volan.garage.testing;

import static com.volan.garage.testing.CarSteps.CARS;

import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import java.util.Map;

/** What people do with the expenses of their cars in the tests, in their words. */
public final class ExpenseSteps {

  private ExpenseSteps() {}

  public static String expensesOf(final Object carId) {
    return CARS + "/" + carId + "/expenses";
  }

  /** Only what every expense needs; tests say what is different with {@link FillSteps#but}. */
  public static Map<String, Object> expense(final String kind, final String day) {
    return Map.of("kind", kind, "spentOn", day, "totalCents", 18_000, "title", "Made-up work");
  }

  public static ValidatableResponse addExpense(
      final RequestSpecification who,
      final Object carId,
      final String key,
      final Map<String, ?> expense) {
    return who.contentType(ContentType.JSON)
        .header("Idempotency-Key", key)
        .body(expense)
        .post(expensesOf(carId))
        .then();
  }

  public static ValidatableResponse changeExpense(
      final RequestSpecification who,
      final Object carId,
      final Object expenseId,
      final Map<String, ?> expense) {
    return who.contentType(ContentType.JSON)
        .body(expense)
        .put(expensesOf(carId) + "/" + expenseId)
        .then();
  }

  public static ValidatableResponse deleteExpense(
      final RequestSpecification who, final Object carId, final Object expenseId) {
    return who.delete(expensesOf(carId) + "/" + expenseId).then();
  }

  public static ValidatableResponse listExpenses(
      final RequestSpecification who, final Object carId, final String query) {
    return who.get(expensesOf(carId) + query).then();
  }
}
