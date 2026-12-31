package com.volan.garage.bm.cost.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.cost.entity.CostKind;
import com.volan.garage.bm.cost.entity.CostOfKindDO;
import com.volan.garage.bm.cost.entity.CostOfMonthDO;
import com.volan.garage.bm.cost.entity.CostPartDO;
import com.volan.garage.bm.cost.entity.CostPeriodDO;
import com.volan.garage.bm.cost.entity.CostsDO;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Every number here was calculated by hand. */
class CostCalculationBATest {

  private static final YearMonth APRIL = YearMonth.of(2026, 4);
  private static final YearMonth JUNE = YearMonth.of(2026, 6);
  private static final CostPeriodDO SPRING =
      new CostPeriodDO(LocalDate.of(2026, 4, 30), LocalDate.of(2026, 6, 1));

  private static CostsDO costs(final CostPartDO... parts) {
    return new CostCalculationBA().calculate(SPRING, List.of(parts));
  }

  private static CostPartDO part(
      final CostKind kind, final YearMonth month, final long cents, final Integer... km) {
    return new CostPartDO(
        kind, month, cents, km.length == 0 ? null : km[0], km.length == 0 ? null : km[1]);
  }

  @Test
  void insuranceFuelAndARepairOverEightThousandKilometres() {
    final CostsDO costs =
        costs(
            part(CostKind.INSURANCE, APRIL, 30_000),
            part(CostKind.FUEL, APRIL, 40_000, 50_000, 53_000),
            part(CostKind.FUEL, JUNE, 30_000, 55_000, 58_000),
            part(CostKind.REPAIR, JUNE, 20_000, 57_000, 57_000));

    assertThat(costs)
        .isEqualTo(
            new CostsDO(
                SPRING,
                120_000,
                List.of(
                    new CostOfKindDO(CostKind.FUEL, 70_000),
                    new CostOfKindDO(CostKind.INSURANCE, 30_000),
                    new CostOfKindDO(CostKind.REPAIR, 20_000)),
                List.of(
                    new CostOfMonthDO(APRIL, 70_000),
                    new CostOfMonthDO(YearMonth.of(2026, 5), 0),
                    new CostOfMonthDO(JUNE, 50_000)),
                8_000,
                1_500L));
  }

  @Test
  void theReadingsOfFillsAndExpensesCountTogether() {
    assertThat(
            costs(
                    part(CostKind.FUEL, APRIL, 0, 1_000, 1_000),
                    part(CostKind.WASH, JUNE, 1_000, 900, 900))
                .kilometres())
        .isEqualTo(100);
  }

  @Test
  void withoutTwoDifferentReadingsNobodyKnowsTheKilometres() {
    for (final CostsDO costs :
        List.of(
            costs(),
            costs(part(CostKind.TAX, APRIL, 100)),
            costs(part(CostKind.FUEL, APRIL, 100, 5_000, 5_000)),
            costs(
                part(CostKind.FUEL, APRIL, 100, 5_000, 5_000),
                part(CostKind.REPAIR, JUNE, 100, 5_000, 5_000)))) {
      assertThat(costs.kilometres()).isNull();
      assertThat(costs.centsPer100Km()).isNull();
    }
  }

  /** 1 cent for 200 km is half a cent for 100, for 201 km it is less. */
  @ParameterizedTest
  @CsvSource({
    "1, 200, 1",
    "1, 201, 0",
    "1, 199, 1",
    "3, 200, 2",
    "0, 200, 0",
    "5, 1, 500",
    "1, 3, 33",
    "2, 3, 67",
    "100000000000, 2000000, 5000000"
  })
  void aHalfIsRoundedUp(final long cents, final int km, final long expected) {
    assertThat(costs(part(CostKind.FUEL, APRIL, cents, 0, km)).centsPer100Km()).isEqualTo(expected);
  }

  @Test
  void aKindThatCostNothingIsLeftOutAndTheSamePriceHasAFixedOrder() {
    assertThat(
            costs(
                    part(CostKind.FUEL, APRIL, 100),
                    part(CostKind.TOLL, APRIL, 0),
                    part(CostKind.WASH, APRIL, 1),
                    part(CostKind.TAX, JUNE, 100))
                .byKind())
        .extracting(CostOfKindDO::kind)
        .containsExactly(CostKind.TAX, CostKind.FUEL, CostKind.WASH);
  }
}
