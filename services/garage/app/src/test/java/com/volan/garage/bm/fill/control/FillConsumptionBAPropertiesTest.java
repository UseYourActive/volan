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
import java.util.UUID;
import net.jqwik.api.Arbitraries;
import net.jqwik.api.Arbitrary;
import net.jqwik.api.Combinators;
import net.jqwik.api.ForAll;
import net.jqwik.api.Property;
import net.jqwik.api.Provide;

/** What must be true for every history of a car, tried with many made-up ones. */
class FillConsumptionBAPropertiesTest {

  /** A fill, this many kilometres after the one before. */
  record Step(int km, Fuel fuel, int amountMilli, boolean full) {}

  @Provide
  Arbitrary<List<Step>> histories() {
    return Combinators.combine(
            Arbitraries.integers().between(1, 2_000),
            Arbitraries.of(Fuel.PETROL, Fuel.LPG),
            Arbitraries.integers().between(1, 1_000_000),
            Arbitraries.of(true, false))
        .as(Step::new)
        .list()
        .ofMinSize(1)
        .ofMaxSize(40);
  }

  @Property
  void theConsumptionsTogetherAreWhatWasFilledBetweenTheFirstAndTheLastFullTank(
      @ForAll("histories") final List<Step> steps) {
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
