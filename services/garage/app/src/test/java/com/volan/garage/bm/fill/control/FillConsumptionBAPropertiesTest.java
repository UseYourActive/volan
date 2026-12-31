package com.volan.garage.bm.fill.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillBE;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.LongStream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

/** What must be true for every history of a car, tried with many made-up ones. */
class FillConsumptionBAPropertiesTest {

  /** A fill, this many kilometres after the one before. */
  record Step(int km, Fuel fuel, int amountMilli, boolean full) {}

  /** Each seed is one history, always the same, so a red one can be repeated. */
  static LongStream seeds() {
    return LongStream.range(0, 1_000);
  }

  @ParameterizedTest
  @MethodSource("seeds")
  void theConsumptionsTogetherAreWhatWasFilledBetweenTheFirstAndTheLastFullTank(final long seed) {
    final List<Step> steps = history(new Random(seed));

    final List<MeasuredFillDO> all = new FillConsumptionBA().measure(fills(steps));

    for (final Fuel fuel : List.of(Fuel.PETROL, Fuel.LPG)) {
      final List<MeasuredFillDO> ofFuel =
          all.stream().filter(m -> m.fill().details().fuel() == fuel).toList();
      final int[] full = fullOnes(ofFuel);
      if (full.length < 2) {
        assertThat(ofFuel).allMatch(m -> m.consumptionPer100Km() == null);
        continue;
      }
      // In hundredths of a thousandth, so nothing is rounded here
      final long filled =
          100
              * ofFuel.subList(full[0] + 1, full[full.length - 1] + 1).stream()
                  .mapToLong(m -> m.fill().details().amountMilli())
                  .sum();
      long weighted = 0;
      for (int i = 1; i < full.length; i++) {
        weighted +=
            ofFuel.get(full[i]).consumptionPer100Km()
                * (km(ofFuel.get(full[i])) - km(ofFuel.get(full[i - 1])));
      }
      // Each consumption is at most a half away, for each of its kilometres
      final long kilometres = km(ofFuel.get(full[full.length - 1])) - km(ofFuel.get(full[0]));
      assertThat(2 * Math.abs(weighted - filled)).isLessThanOrEqualTo(kilometres);
    }
  }

  private static List<Step> history(final Random random) {
    final int size = random.nextInt(1, 41);
    final List<Step> steps = new ArrayList<>();
    for (int i = 0; i < size; i++) {
      steps.add(
          new Step(
              oftenAnEdge(random, 2_000),
              random.nextBoolean() ? Fuel.PETROL : Fuel.LPG,
              oftenAnEdge(random, 1_000_000),
              random.nextBoolean()));
    }
    return steps;
  }

  /** From 1 to max; one in ten is the smallest and one in ten the largest. */
  private static int oftenAnEdge(final Random random, final int max) {
    return switch (random.nextInt(10)) {
      case 0 -> 1;
      case 1 -> max;
      default -> random.nextInt(1, max + 1);
    };
  }

  private static int[] fullOnes(final List<MeasuredFillDO> fills) {
    final int[] places = new int[fills.size()];
    int count = 0;
    for (int i = 0; i < fills.size(); i++) {
      if (fills.get(i).fill().details().full()) {
        places[count++] = i;
      }
    }
    return Arrays.copyOf(places, count);
  }

  private static long km(final MeasuredFillDO measured) {
    return measured.fill().details().odometerKm();
  }

  private static List<FillBE> fills(final List<Step> steps) {
    final List<FillBE> fills = new ArrayList<>();
    int km = 0;
    for (final Step step : steps) {
      km += step.km();
      fills.add(
          new FillBE(
              UUID.randomUUID(),
              fills.size(),
              new FillDetailsDO(
                  LocalDate.of(2026, 5, 2),
                  km,
                  step.fuel(),
                  step.amountMilli(),
                  0,
                  step.full(),
                  false)));
    }
    return fills;
  }
}
