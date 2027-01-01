package com.volan.garage.test;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.generated.contract.garage.v1.model.Fill;
import com.volan.garage.generated.contract.garage.v1.model.Fuel;
import com.volan.garage.generated.contract.garage.v1.model.ImportCheck;
import com.volan.garage.generated.contract.garage.v1.model.ImportContradiction;
import com.volan.garage.generated.contract.garage.v1.model.ImportFill;
import com.volan.garage.generated.contract.garage.v1.model.ImportKind;
import com.volan.garage.generated.contract.garage.v1.model.ImportRefusal;
import com.volan.garage.generated.contract.garage.v1.model.ImportRequest;
import com.volan.garage.generated.contract.garage.v1.model.ImportResult;
import com.volan.garage.generated.contract.garage.v1.model.ImportState;
import com.volan.garage.generated.contract.garage.v1.model.ModelImport;
import com.volan.garage.generated.contract.garage.v1.model.Problem;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("contract")
class ImportsContractTest {

  private final String anna = "anna-" + UUID.randomUUID();
  private final UUID car = Cars.added(anna).getCarId();

  @Test
  void aCheckHasAResultForEachEntryInTheirOrder() {
    final ImportRequest request =
        new ImportRequest()
            .addFillsItem(full(2, 10_000))
            .addFillsItem(full(3, 9_999))
            .addFillsItem(full(4, 10_100).amountMilli(0L));

    final ImportCheck check =
        Imports.check(anna, car, request).then().statusCode(200).extract().as(ImportCheck.class);

    assertThat(check.getFills())
        .containsExactly(
            new ImportResult().state(ImportState.NEW),
            new ImportResult()
                .state(ImportState.REFUSED)
                .code(ImportRefusal.ODOMETER_DOES_NOT_FIT)
                .contradicts(
                    new ImportContradiction()
                        .filledOn(LocalDate.of(2026, 5, 2))
                        .odometerKm(10_000)),
            new ImportResult()
                .state(ImportState.REFUSED)
                .code(ImportRefusal.INVALID_FIELD)
                .field("amountMilli"));
    assertThat(Fills.page(anna, car, "").getFills()).isEmpty();
  }

  @Test
  void anImportSavesTheFillsOnce() {
    final ImportRequest request =
        new ImportRequest().addFillsItem(full(2, 10_000)).addFillsItem(full(9, 10_500));

    final ModelImport done =
        Imports.add(anna, car, UUID.randomUUID(), request)
            .then()
            .statusCode(201)
            .extract()
            .as(ModelImport.class);

    assertThat(done.getImportId()).isNotNull();
    assertThat(done.getImportedAt()).isNotNull();
    assertThat(done.getKind()).isEqualTo(ImportKind.FILLS);
    assertThat(done.getEntries()).isEqualTo(2);
    assertThat(Fills.page(anna, car, "").getFills())
        .extracting(Fill::getOdometerKm)
        .containsExactly(10_500, 10_000);
    final Problem again =
        Imports.add(anna, car, UUID.randomUUID(), request)
            .then()
            .statusCode(409)
            .contentType("application/problem+json")
            .extract()
            .as(Problem.class);
    assertThat(again.getCode()).isEqualTo("IMPORT_CHECK_OUTDATED");
  }

  @Test
  void theSecondOfTwoEqualEntriesIsImportedWithoutTheFirst() {
    final ImportRequest first = new ImportRequest().addFillsItem(full(2, 10_000));
    Imports.add(anna, car, UUID.randomUUID(), first).then().statusCode(201);
    final ImportRequest both =
        new ImportRequest().addFillsItem(full(2, 10_000)).addFillsItem(full(2, 10_000));

    final ImportCheck check =
        Imports.check(anna, car, both).then().statusCode(200).extract().as(ImportCheck.class);

    assertThat(check.getFills())
        .containsExactly(
            new ImportResult().state(ImportState.ALREADY_THERE),
            new ImportResult().state(ImportState.NEW).equalNumber(2));
    final ImportRequest onlyNew =
        new ImportRequest()
            .addFillsItem(full(2, 10_000).equalNumber(check.getFills().getLast().getEqualNumber()));
    Imports.add(anna, car, UUID.randomUUID(), onlyNew).then().statusCode(201);
    assertThat(Fills.page(anna, car, "").getFills()).hasSize(2);
  }

  private static ImportFill full(final int dayOfMay, final long km) {
    return new ImportFill()
        .filledOn(LocalDate.of(2026, 5, dayOfMay))
        .odometerKm(km)
        .fuel(Fuel.LPG)
        .amountMilli(30_000L)
        .totalCents(4_200L)
        .full(true);
  }
}
