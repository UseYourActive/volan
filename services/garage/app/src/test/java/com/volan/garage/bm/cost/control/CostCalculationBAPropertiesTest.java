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
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Random;
import java.util.stream.LongStream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** What must be true for the costs of every car, tried with many made-up ones. */
class CostCalculationBAPropertiesTest {

  /** Each seed is one car, always the same, so a red one can be repeated. */
  static LongStream seeds() {
    return LongStream.range(0, 1_000);
  }

  @ParameterizedTest
  @MethodSource("seeds")
  void kindsAndMonthsAreBothTheTotal(final long seed) {
    final Random random = new Random(seed);
    final LocalDate from = LocalDate.of(2000, 1, 1).plusDays(random.nextInt(10_000));
    final CostPeriodDO period = new CostPeriodDO(from, from.plusDays(random.nextInt(2_000)));
    final List<CostPartDO> parts = parts(random, period.months());
    long expected = 0;
    for (final CostPartDO part : parts) {
      expected += part.totalCents();
    }

    final CostsDO costs = new CostCalculationBA().calculate(period, parts);

    assertThat(costs.totalCents()).isEqualTo(expected);
    assertThat(costs.byKind().stream().mapToLong(CostOfKindDO::totalCents).sum())
        .isEqualTo(expected);
    assertThat(costs.byMonth().stream().mapToLong(CostOfMonthDO::totalCents).sum())
        .isEqualTo(expected);
    assertThat(costs.byKind())
        .allMatch(cost -> cost.totalCents() > 0)
        .isSortedAccordingTo(Comparator.comparingLong(CostOfKindDO::totalCents).reversed())
        .extracting(CostOfKindDO::kind)
        .doesNotHaveDuplicates();
    assertThat(costs.byMonth())
        .extracting(CostOfMonthDO::month)
        .startsWith(YearMonth.from(period.from()))
        .endsWith(YearMonth.from(period.to()))
        .isSorted()
        .doesNotHaveDuplicates();
    assertThat(costs.centsPer100Km() == null).isEqualTo(costs.kilometres() == null);
  }

  private static List<CostPartDO> parts(final Random random, final List<YearMonth> months) {
    final List<CostPartDO> parts = new ArrayList<>();
    for (int i = random.nextInt(60); i > 0; i--) {
      final int km = random.nextInt(2_000_000);
      final boolean read = random.nextBoolean();
      parts.add(
          new CostPartDO(
              CostKind.values()[random.nextInt(CostKind.values().length)],
              months.get(random.nextInt(months.size())),
              random.nextInt(4) == 0 ? 0 : random.nextLong(100_000_000_000L),
              read ? km : null,
              read ? km + random.nextInt(1_000) : null));
    }
    return parts;
  }
}
