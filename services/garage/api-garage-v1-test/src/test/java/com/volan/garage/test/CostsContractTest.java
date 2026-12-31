package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.CostKind;
import com.volan.garage.generated.contract.garage.v1.model.CostOfKind;
import com.volan.garage.generated.contract.garage.v1.model.CostOfMonth;
import com.volan.garage.generated.contract.garage.v1.model.Costs;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseDetails;
import com.volan.garage.generated.contract.garage.v1.model.ExpenseKind;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class CostsContractTest {

  private static final String SPRING = "?from=2026-04-30&to=2026-06-01";

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void theCostsHaveEverythingTheContractPromises() {
    spent(ExpenseKind.REPAIR, LocalDate.of(2026, 4, 30), 20_000, 50_000);
    spent(ExpenseKind.TYRES, LocalDate.of(2026, 6, 1), 40_000, 54_000);

    assertThat(costs(SPRING))
        .isEqualTo(
            new Costs()
                .from(LocalDate.of(2026, 4, 30))
                .to(LocalDate.of(2026, 6, 1))
                .totalCents(60_000L)
                .byKind(
                    List.of(
                        new CostOfKind().kind(CostKind.TYRES).totalCents(40_000L),
                        new CostOfKind().kind(CostKind.REPAIR).totalCents(20_000L)))
                .byMonth(
                    List.of(
                        new CostOfMonth().month("2026-04").totalCents(20_000L),
                        new CostOfMonth().month("2026-05").totalCents(0L),
                        new CostOfMonth().month("2026-06").totalCents(40_000L)))
                .kilometres(4_000)
                .centsPer100Km(1_500L));
  }

  @Test
  void aCarWithoutCostsIsNoError() {
    final Costs costs = costs("");

    assertThat(costs.getTotalCents()).isZero();
    assertThat(costs.getByKind()).isEmpty();
    assertThat(costs.getKilometres()).isNull();
    assertThat(costs.getCentsPer100Km()).isNull();
  }

  @Test
  void everyRefusalHasTheSameForm() {
    assertProblem(Cars.nobody().get(CarCosts.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(CarCosts.path(car)), 403, "NOT_ALLOWED");
    assertProblem(CarCosts.ask(boris, car, SPRING), 404, "CAR_NOT_FOUND");
    assertProblem(
        CarCosts.ask(anna, car, "?from=2026-05-02&to=2026-05-01"), 400, "INVALID_REQUEST");
  }

  private Costs costs(final String query) {
    return CarCosts.ask(anna, car, query).then().statusCode(200).extract().as(Costs.class);
  }

  private void spent(final ExpenseKind kind, final LocalDate day, final int cents, final int km) {
    Expenses.add(
            anna,
            car,
            UUID.randomUUID(),
            new ExpenseDetails()
                .kind(kind)
                .spentOn(day)
                .totalCents(cents)
                .title("Made-up work")
                .odometerKm(km))
        .then()
        .statusCode(201);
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
