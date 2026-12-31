package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.endsWith;

import com.volan.garage.generated.contract.garage.v1.model.Fill;
import com.volan.garage.generated.contract.garage.v1.model.FillDetails;
import com.volan.garage.generated.contract.garage.v1.model.FillPage;
import com.volan.garage.generated.contract.garage.v1.model.Fuel;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import io.restassured.response.Response;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class FillsContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final String boris = "boris-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void aFillHasEverythingTheContractPromises() {
    noted(full(2, 10_000, 30_000));
    final Response answer = Fills.note(anna, car, UUID.randomUUID(), full(16, 10_800, 48_000));

    final Fill fill = answer.then().statusCode(201).extract().as(Fill.class);
    answer.then().header("Location", endsWith(Fills.path(car) + "/" + fill.getFillId()));
    assertThat(fill)
        .isEqualTo(
            new Fill()
                .fillId(fill.getFillId())
                .filledOn(LocalDate.of(2026, 5, 16))
                .odometerKm(10_800)
                .fuel(Fuel.LPG)
                .amountMilli(48_000)
                .totalCents(4_200)
                .full(true)
                .missedBefore(false)
                .consumptionPer100Km(6_000L));
    assertThat(Fills.page(anna, car, "").getFills()).first().isEqualTo(fill);
  }

  @Test
  void aListHasPagesAndEachSaysTheSameConsumption() {
    noted(full(2, 10_000, 30_000));
    noted(full(9, 10_400, 20_000));
    noted(full(16, 10_800, 28_000));

    final FillPage all = Fills.page(anna, car, "");
    assertThat(all.getFills())
        .extracting(Fill::getConsumptionPer100Km)
        .containsExactly(7_000L, 5_000L, null);
    final FillPage first = Fills.page(anna, car, "?size=1");
    final FillPage second = Fills.page(anna, car, "?size=2&after=" + first.getNextAfter());
    assertThat(first.getFills()).isEqualTo(all.getFills().subList(0, 1));
    assertThat(second.getFills()).isEqualTo(all.getFills().subList(1, 3));
    assertThat(second.getNextAfter()).isNull();
  }

  @Test
  void aFillIsChangedAndDeleted() {
    final UUID fill = noted(full(2, 10_000, 30_000)).getFillId();

    final Fill changed =
        Fills.change(anna, car, fill, full(3, 10_001, 20_000))
            .then()
            .statusCode(200)
            .extract()
            .as(Fill.class);
    assertThat(Fills.page(anna, car, "").getFills()).containsExactly(changed);
    assertThat(changed.getOdometerKm()).isEqualTo(10_001);

    Fills.delete(anna, car, fill).then().statusCode(204);
    assertThat(Fills.page(anna, car, "").getFills()).isEmpty();
  }

  @Test
  void everyRefusalHasTheSameForm() {
    final FillDetails wanted = full(2, 10_000, 30_000);
    final UUID fill = noted(wanted).getFillId();

    assertProblem(Cars.nobody().get(Fills.path(car)), 401, "NOT_SIGNED_IN");
    assertProblem(Client.signedIn(anna, "customer").get(Fills.path(car)), 403, "NOT_ALLOWED");
    assertProblem(Fills.list(boris, car, ""), 404, "CAR_NOT_FOUND");
    assertProblem(Fills.change(boris, car, fill, wanted), 404, "CAR_NOT_FOUND");
    assertProblem(Fills.delete(anna, car, UUID.randomUUID()), 404, "FILL_NOT_FOUND");
    assertProblem(refused(full(3, 9_999, 30_000)), 422, "ODOMETER_DOES_NOT_FIT");
    assertProblem(refused(full(3, 10_001, 30_000).fuel(null)), 422, "FUEL_MISSING");
    assertProblem(refused(full(3, 10_001, 0)), 400, "INVALID_REQUEST");
    Cars.archive(anna, car).then().statusCode(200);
    assertProblem(Fills.delete(anna, car, fill), 409, "CAR_ARCHIVED");
  }

  private Response refused(final FillDetails fill) {
    return Fills.note(anna, car, UUID.randomUUID(), fill);
  }

  private Fill noted(final FillDetails fill) {
    return Fills.note(anna, car, UUID.randomUUID(), fill)
        .then()
        .statusCode(201)
        .extract()
        .as(Fill.class);
  }

  private static FillDetails full(final int dayOfMay, final int km, final int amountMilli) {
    return new FillDetails()
        .filledOn(LocalDate.of(2026, 5, dayOfMay))
        .odometerKm(km)
        .fuel(Fuel.LPG)
        .amountMilli(amountMilli)
        .totalCents(4_200)
        .full(true);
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
