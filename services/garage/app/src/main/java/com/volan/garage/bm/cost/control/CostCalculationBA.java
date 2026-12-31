package com.volan.garage.bm.cost.control;

import static java.util.stream.Collectors.groupingBy;
import static java.util.stream.Collectors.summingLong;

import com.volan.garage.bm.cost.entity.CostKind;
import com.volan.garage.bm.cost.entity.CostOfKindDO;
import com.volan.garage.bm.cost.entity.CostOfMonthDO;
import com.volan.garage.bm.cost.entity.CostPartDO;
import com.volan.garage.bm.cost.entity.CostPeriodDO;
import com.volan.garage.bm.cost.entity.CostsDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/** What a car cost altogether, by kind, by month and for its kilometres. */
@ApplicationScoped
public class CostCalculationBA {

  private static final int DISTANCE_KM = 100;

  /**
   * @param parts only of months in the period
   */
  public CostsDO calculate(final CostPeriodDO period, final List<CostPartDO> parts) {
    final long totalCents = parts.stream().mapToLong(CostPartDO::totalCents).sum();
    final Integer kilometres = kilometres(parts);
    return new CostsDO(
        period,
        totalCents,
        byKind(parts),
        byMonth(period, parts),
        kilometres,
        kilometres == null ? null : per100Km(totalCents, kilometres));
  }

  /** Of two that cost the same, the one that {@link CostKind} names first. */
  private static List<CostOfKindDO> byKind(final List<CostPartDO> parts) {
    final Map<CostKind, Long> cents =
        parts.stream().collect(groupingBy(CostPartDO::kind, summingLong(CostPartDO::totalCents)));
    return cents.entrySet().stream()
        .filter(entry -> entry.getValue() > 0)
        .map(entry -> new CostOfKindDO(entry.getKey(), entry.getValue()))
        .sorted(
            Comparator.comparingLong(CostOfKindDO::totalCents)
                .reversed()
                .thenComparing(CostOfKindDO::kind))
        .toList();
  }

  private static List<CostOfMonthDO> byMonth(
      final CostPeriodDO period, final List<CostPartDO> parts) {
    final Map<YearMonth, Long> cents =
        parts.stream().collect(groupingBy(CostPartDO::month, summingLong(CostPartDO::totalCents)));
    return period.months().stream()
        .map(month -> new CostOfMonthDO(month, cents.getOrDefault(month, 0L)))
        .toList();
  }

  /** Null when nobody can know them: with no reading, or always the same one. */
  private static Integer kilometres(final List<CostPartDO> parts) {
    final var readings =
        parts.stream()
            .flatMap(part -> Stream.of(part.lowestKm(), part.highestKm()).filter(Objects::nonNull))
            .mapToInt(Integer::intValue)
            .summaryStatistics();
    return readings.getMax() > readings.getMin() ? readings.getMax() - readings.getMin() : null;
  }

  /** Rounded to the nearest, a half upwards. */
  private static long per100Km(final long totalCents, final int kilometres) {
    return (totalCents * DISTANCE_KM + kilometres / 2) / kilometres;
  }
}
