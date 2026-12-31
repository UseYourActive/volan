package com.volan.garage.bm.fill.control;

import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillBE;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** Every expected number is worked out by hand. */
class FillConsumptionBATest {

  @Test
  void aFillThatIsNotFullCountsForTheNextFullOne() {
    // 20 l and 28 l on 800 km
    assertThat(measured(full(10_000, 30_000), notFull(10_400, 20_000), full(10_800, 28_000)))
        .containsExactly(null, null, 6_000L);
  }

  @Test
  void eachFullFillBeginsAnew() {
    // 35 l on 500 km, then 32 l on 400 km
    assertThat(measured(full(10_000, 30_000), full(10_500, 35_000), full(10_900, 32_000)))
        .containsExactly(null, 7_000L, 8_000L);
  }

  @Test
  void whatWasFilledBeforeTheFirstFullTankSaysNothing() {
    assertThat(measured(notFull(9_000, 10_000), full(10_000, 30_000), full(10_500, 35_000)))
        .containsExactly(null, null, 7_000L);
  }

  @Test
  void afterAMissedFillTheNextFullOneSaysNothingAndTheOneAfterItDoes() {
    assertThat(
            measured(
                full(10_000, 30_000),
                missedBefore(notFull(10_400, 20_000)),
                full(10_800, 28_000),
                full(11_300, 35_000)))
        .containsExactly(null, null, null, 7_000L);
  }

  @Test
  void aFillMissedRightBeforeAFullOneHidesOnlyThatOne() {
    assertThat(
            measured(
                full(10_000, 30_000), missedBefore(full(10_800, 28_000)), full(11_300, 35_000)))
        .containsExactly(null, null, 7_000L);
  }

  @Test
  void eachFuelIsMeasuredForItself() {
    // LPG 48 l on 800 km; petrol 5 l on 500 km. The missed fill of petrol is none of LPG
    assertThat(
            measured(
                full(10_000, 30_000),
                of(Fuel.PETROL, full(10_100, 40_000)),
                of(Fuel.PETROL, full(10_600, 5_000)),
                of(Fuel.PETROL, missedBefore(full(10_700, 9_000))),
                full(10_800, 48_000)))
        .containsExactly(null, null, 1_000L, null, 6_000L);
  }

  @Test
  void withoutKilometresInBetweenThereIsNoConsumption() {
    assertThat(measured(full(10_000, 30_000), full(10_000, 2_000), full(10_001, 60)))
        .containsExactly(null, null, 6_000L);
  }

  @Test
  void itIsRoundedToTheNearestAndAHalfUpwards() {
    // 100 / 3 = 33.33, 200 / 3 = 66.67, 100 / 8 = 12.5
    assertThat(measured(full(0, 1), full(3, 1), full(6, 2), full(14, 1)))
        .containsExactly(null, 33L, 67L, 13L);
  }

  @Test
  void theLargestNumbersStillFit() {
    final FillDetailsDO[] fills =
        Stream.concat(
                Stream.of(full(0, 1)),
                Stream.concat(
                    Stream.generate(() -> notFull(0, 1_000_000)).limit(2_999),
                    Stream.of(full(1, 1_000_000))))
            .toArray(FillDetailsDO[]::new);

    assertThat(measured(fills).getLast()).isEqualTo(300_000_000_000L);
  }

  @Test
  void aCarWithoutFillsHasNothingToMeasure() {
    assertThat(measured()).isEmpty();
  }

  private static List<Long> measured(final FillDetailsDO... oldestFirst) {
    final List<FillBE> fills =
        Stream.of(oldestFirst).map(details -> new FillBE(UUID.randomUUID(), 1, details)).toList();
    final List<MeasuredFillDO> measured = new FillConsumptionBA().measure(fills);
    assertThat(measured).extracting(MeasuredFillDO::fill).containsExactlyElementsOf(fills);
    return measured.stream().map(MeasuredFillDO::consumptionPer100Km).toList();
  }

  private static FillDetailsDO full(final int km, final int amountMilli) {
    return new FillDetailsDO(
        LocalDate.of(2026, 5, 2), km, Fuel.LPG, amountMilli, 4_200, true, false);
  }

  private static FillDetailsDO notFull(final int km, final int amountMilli) {
    return new FillDetailsDO(
        LocalDate.of(2026, 5, 2), km, Fuel.LPG, amountMilli, 4_200, false, false);
  }

  private static FillDetailsDO missedBefore(final FillDetailsDO fill) {
    return new FillDetailsDO(
        fill.filledOn(), fill.odometerKm(), fill.fuel(), fill.amountMilli(), 0, fill.full(), true);
  }

  private static FillDetailsDO of(final Fuel fuel, final FillDetailsDO fill) {
    return new FillDetailsDO(
        fill.filledOn(),
        fill.odometerKm(),
        fuel,
        fill.amountMilli(),
        0,
        fill.full(),
        fill.missedBefore());
  }
}
