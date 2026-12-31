package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;

import com.volan.garage.generated.contract.garage.v1.model.Expense;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseDetails;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseKind;
import com.volan.garage.generated.contract.garage.v1.model.ExpensePage;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class ExpensesContractTest {

  private static final LocalDate DAY = LocalDate.of(2026, 5, 2);

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void anExpenseHasEverythingTheContractPromises() {
    final UUID key = UUID.randomUUID();
    final ExpenseDetails wanted =
        spent(ExpenseKind.REPAIR).odometerKm(123_456).workshop("Example Garage").note("By card");
    final Response answer = Expenses.add(anna, car, key, wanted);

    final Expense expense = answer.then().statusCode(201).extract().as(Expense.class);
    answer.then().header("Location", endsWith(Expenses.path(car) + "/" + expense.getExpenseId()));
    assertThat(expense)
        .isEqualTo(
            new Expense()
                .expenseId(expense.getExpenseId())
                .kind(ExpenseKind.REPAIR)
                .spentOn(DAY)
                .totalCents(18_000)
                .title("Made-up work")
                .odometerKm(123_456)
                .workshop("Example Garage")
                .note("By card"));
    assertThat(Expenses.add(anna, car, key, wanted).as(Expense.class)).isEqualTo(expense);
    assertThat(Expenses.page(anna, car, "").getExpenses()).containsExactly(expense);
  }

  @Test
  void aListHasPagesAndTheServiceHistoryIsAPartOfIt() {
    final Expense repair = added(spent(ExpenseKind.REPAIR));
    final Expense parking = added(spent(ExpenseKind.PARKING));
    final Expense tyres = added(spent(ExpenseKind.TYRES));

    final ExpensePage first = Expenses.page(anna, car, "?size=1");
    final ExpensePage second = Expenses.page(anna, car, "?size=2&after=" + first.getNextAfter());
    assertThat(first.getExpenses()).containsExactly(tyres);
    assertThat(second.getExpenses()).containsExactly(parking, repair);
    assertThat(second.getNextAfter()).isNull();
    assertThat(Expenses.page(anna, car, "?history=true").getExpenses())
        .containsExactly(tyres, repair);
  }

  @Test
  void anExpenseIsChangedAndDeleted() {
    final UUID expense = added(spent(ExpenseKind.REPAIR)).getExpenseId();

    final Expense changed =
        Expenses.change(anna, car, expense, spent(ExpenseKind.WASH))
            .then()
            .statusCode(200)
            .extract()
            .as(Expense.class);
    assertThat(changed.getKind()).isEqualTo(ExpenseKind.WASH);
    assertThat(Expenses.page(anna, car, "").getExpenses()).containsExactly(changed);

    Expenses.delete(anna, car, expense).then().statusCode(204);
    assertThat(Expenses.page(anna, car, "").getExpenses()).isEmpty();
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final ExpenseDetails wanted = spent(ExpenseKind.REPAIR);
    final UUID expense = added(wanted).getExpenseId();

    assertProblem(Cars.nobody().get(Expenses.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(Expenses.path(car)), 403, "NOT_ALLOWED");
    assertProblem(Expenses.list(boris, car, ""), 404, "CAR_NOT_FOUND");
    assertProblem(Expenses.change(boris, car, expense, wanted), 404, "CAR_NOT_FOUND");
    assertProblem(Expenses.delete(anna, car, UUID.randomUUID()), 404, "EXPENSE_NOT_FOUND");
    assertProblem(refused(spent(ExpenseKind.REPAIR).totalCents(-1)), 400, "INVALID_REQUEST");
    Cars.archive(anna, car).then().statusCode(200);
    assertProblem(refused(wanted), 409, "CAR_ARCHIVED");
  }

  private Response refused(final ExpenseDetails expense) {
    return Expenses.add(anna, car, UUID.randomUUID(), expense);
  }

  private Expense added(final ExpenseDetails expense) {
    return Expenses.add(anna, car, UUID.randomUUID(), expense)
        .then()
        .statusCode(201)
        .extract()
        .as(Expense.class);
  }

  private static ExpenseDetails spent(final ExpenseKind kind) {
    return new ExpenseDetails().kind(kind).spentOn(DAY).totalCents(18_000).title("Made-up work");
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
