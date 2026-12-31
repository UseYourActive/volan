package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.expense.boundary.ExpenseBF;
import com.volan.garage.bm.expense.entity.ExpenseBE;
import com.volan.garage.bm.expense.entity.ExpenseDetailsDO;
import com.volan.garage.bm.expense.entity.ExpenseKind;
import com.volan.garage.bm.expense.entity.ExpensePlaceDO;
import com.volan.garage.bm.expense.entity.ExpenseRequestDO;
import com.volan.garage.generated.contract.garage.v1.ExpensesApi;
import com.volan.garage.generated.contract.garage.v1.model.Expense;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseDetails;
import com.volan.garage.generated.contract.garage.v1.model.ExpensePage;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/expenses")
@RolesAllowed("member")
public class ExpenseResource implements ExpensesApi {

  private final ExpenseBF expenses;
  private final JsonWebToken token;
  private final HttpServerResponse response;

  public ExpenseResource(
      final ExpenseBF expenses, final JsonWebToken token, final HttpServerResponse response) {
    this.expenses = expenses;
    this.token = token;
    this.response = response;
  }

  @Override
  @Status(201)
  public Expense addExpense(
      final UUID carId, final String idempotencyKey, final ExpenseDetails request) {
    final var added =
        expenses.add(
            new ExpenseRequestDO(carId, token.getSubject(), idempotencyKey, toDetails(request)));
    response.putHeader(
        HttpHeaders.LOCATION, CarResource.PATH + "/" + carId + "/expenses/" + added.id());
    return toContract(added);
  }

  @Override
  public ExpensePage listExpenses(
      final UUID carId, final Boolean history, final String after, final Integer size) {
    final var page =
        expenses.list(carId, token.getSubject(), history, ExpensePlaceDO.parse(after), size);
    final var next = page.nextAfter();
    return new ExpensePage()
        .expenses(page.expenses().stream().map(ExpenseResource::toContract).toList())
        .nextAfter(next == null ? null : next.asText());
  }

  @Override
  public Expense changeExpense(
      final UUID carId, final UUID expenseId, final ExpenseDetails request) {
    return toContract(expenses.change(expenseId, carId, token.getSubject(), toDetails(request)));
  }

  @Override
  public void deleteExpense(final UUID carId, final UUID expenseId) {
    expenses.delete(expenseId, carId, token.getSubject());
  }

  private static ExpenseDetailsDO toDetails(final ExpenseDetails request) {
    return new ExpenseDetailsDO(
        ExpenseKind.valueOf(request.getKind().name()),
        request.getSpentOn(),
        request.getTotalCents(),
        request.getTitle(),
        request.getOdometerKm(),
        request.getWorkshop(),
        request.getNote());
  }

  private static Expense toContract(final ExpenseBE expense) {
    final var details = expense.details();
    return new Expense()
        .expenseId(expense.id())
        .kind(
            com.volan.garage.generated.contract.garage.v1.model.ExpenseKind.fromValue(
                details.kind().name()))
        .spentOn(details.spentOn())
        .totalCents(details.totalCents())
        .title(details.title())
        .odometerKm(details.odometerKm())
        .workshop(details.workshop())
        .note(details.note());
  }
}
