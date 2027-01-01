package com.volan.garage.bm.fill.control;

import static com.volan.garage.bm.fill.entity.FillFindingDO.ALREADY_THERE;
import static com.volan.garage.bm.fill.entity.FillFindingDO.FUEL_MISSING;
import static com.volan.garage.bm.fill.entity.FillFindingDO.NEW;
import static com.volan.garage.bm.fill.entity.FillFindingDO.newWith;
import static org.assertj.core.api.Assertions.assertThat;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillCheckDO;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.bm.fill.entity.FillFindingDO;
import com.volan.garage.bm.fill.entity.FillReadingDO;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FillComparisonBATest {

  private static final Clock LATE_ON_NEW_YEARS_EVE =
      Clock.fixed(Instant.parse("2026-12-31T21:59:59Z"), ZoneOffset.UTC);

  private final FillComparisonBA comparison =
      new FillComparisonBA(new FillDayBA(LATE_ON_NEW_YEARS_EVE, () -> ZoneId.of("Europe/Sofia")));

  private static FillDetailsDO fill(final String day, final int km) {
    return fill(day, km, Fuel.LPG, 4_200);
  }

  private static FillDetailsDO fill(
      final String day, final int km, final Fuel fuel, final int cents) {
    return new FillDetailsDO(LocalDate.parse(day), km, fuel, 30_000, cents, true, false);
  }

  private static FillFindingDO contradicting(final String day, final int km) {
    return FillFindingDO.contradicting(new FillReadingDO(LocalDate.parse(day), km));
  }

  /** The fills of the car were typed, so their keys say nothing. */
  private static Map<String, FillDetailsDO> car(final FillDetailsDO... typed) {
    final Map<String, FillDetailsDO> there = new HashMap<>();
    for (final FillDetailsDO fill : typed) {
      there.put("click-" + there.size(), fill);
    }
    return there;
  }

  private FillCheckDO check(
      final Map<String, FillDetailsDO> there, final FillDetailsDO... entries) {
    return comparison.compare(Arrays.stream(entries).map(FillEntryDO::of).toList(), null, there);
  }

  /** In the order they were sent and in the opposite one. */
  private void bothOrders(
      final Map<String, FillDetailsDO> there,
      final List<FillDetailsDO> entries,
      final FillFindingDO... expected) {
    assertThat(check(there, entries.toArray(FillDetailsDO[]::new)).findings())
        .containsExactly(expected);
    assertThat(check(there, entries.reversed().toArray(FillDetailsDO[]::new)).findings())
        .containsExactlyElementsOf(Arrays.asList(expected).reversed());
  }

  @Test
  void whatTheCarDoesNotHaveIsNewAndAcceptedOldestFirst() {
    final FillDetailsDO later = fill("2026-05-09", 10_400);
    final FillDetailsDO older = fill("2026-05-02", 10_000);

    final FillCheckDO check = check(Map.of(), later, older);

    assertThat(check.findings()).containsExactly(NEW, NEW);
    assertThat(check.isAllNew()).isTrue();
    assertThat(check.accepted().values()).containsExactly(older, later);
  }

  /** A change of the key would bring every changed fill once more: see the comment in the class. */
  @Test
  void theKeyOfAnImportedFillNeverChanges() {
    final FillCheckDO check =
        check(Map.of(), fill("2026-05-02", 10_000), fill("2026-05-02", 10_000));

    // printf 'import|FILLS|2026-05-02|10000|30000|1' | sha256sum
    assertThat(check.accepted().keySet())
        .containsExactly(
            "fd21d7c13435ffbc7d1462d058dfafba732ac933f0a94c30d25b827f144216f6",
            "70f877854e340ccbd52e669ad4ed419028d40dd9a23e0f039fec3f3e37945e35");
  }

  @Test
  void aFillWithTheSameDayKilometresAndAmountIsThereAlsoWithAnotherFuelAndPrice() {
    assertThat(
            check(
                    car(fill("2026-05-02", 10_000, Fuel.PETROL, 1)),
                    fill("2026-05-02", 10_000, null, 2))
                .findings())
        .containsExactly(ALREADY_THERE);
  }

  @Test
  void ofEqualEntriesAsManyAreThereAsTheCarHas() {
    final FillDetailsDO same = fill("2026-05-02", 10_000);

    assertThat(check(car(same), same, same).findings()).containsExactly(ALREADY_THERE, newWith(2));
    assertThat(check(car(same, same), same, same).findings())
        .containsExactly(ALREADY_THERE, ALREADY_THERE);
  }

  @Test
  void anEqualEntryWithItsNumberIsNewWithoutTheOnesBeforeIt() {
    final FillDetailsDO same = fill("2026-05-02", 10_000);
    final List<FillEntryDO> second = List.of(FillEntryDO.of(same, 2));

    final FillCheckDO check = comparison.compare(second, null, car(same));

    assertThat(check.findings()).containsExactly(newWith(2));
    assertThat(check.isAllNew()).isTrue();
    // It is the second one, so the same file finds it again
    assertThat(check.accepted().keySet())
        .containsExactly("70f877854e340ccbd52e669ad4ed419028d40dd9a23e0f039fec3f3e37945e35");
    assertThat(comparison.compare(second, null, car(same, same)).findings())
        .containsExactly(ALREADY_THERE);
  }

  @Test
  void twoEqualEntriesWithTheSameNumberAreNotBothSaved() {
    final FillDetailsDO same = fill("2026-05-02", 10_000);

    final FillCheckDO check =
        comparison.compare(
            List.of(FillEntryDO.of(same, 2), FillEntryDO.of(same), FillEntryDO.of(same, 2)),
            null,
            Map.of());

    assertThat(check.findings())
        .containsExactly(newWith(2), NEW, FillFindingDO.invalid("equalNumber"));
    assertThat(check.isAllNew()).isFalse();
  }

  @Test
  void anImportedFillIsStillThereAfterItWasChanged() {
    final FillDetailsDO same = fill("2026-05-02", 10_000);
    final Map<String, FillDetailsDO> car = new HashMap<>(check(Map.of(), same, same).accepted());
    car.replaceAll((_, _) -> fill("2026-06-01", 11_000));

    assertThat(check(car, same, same, same).findings())
        .containsExactly(ALREADY_THERE, ALREADY_THERE, newWith(3));
  }

  @Test
  void aDeletedFillIsNewAgainButNotTheFirstOfTwoEqualOnes() {
    final FillDetailsDO same = fill("2026-05-02", 10_000);
    final List<String> keys = List.copyOf(check(Map.of(), same, same).accepted().keySet());

    assertThat(check(Map.of(), same).findings()).containsExactly(NEW);
    assertThat(check(Map.of(keys.getFirst(), same), same, same).findings())
        .containsExactly(ALREADY_THERE, newWith(2));
    // The one that is left is the first by its number and the second by its key
    assertThat(check(Map.of(keys.getLast(), same), same, same).findings())
        .containsExactly(ALREADY_THERE, ALREADY_THERE);
  }

  @Test
  void fewerKilometresThanAnOlderOneAreRefusedInBothOrders() {
    bothOrders(
        Map.of(),
        List.of(fill("2026-05-02", 10_000), fill("2026-05-03", 9_999), fill("2026-05-04", 10_000)),
        NEW,
        contradicting("2026-05-02", 10_000),
        NEW);
  }

  @Test
  void theFillsOfTheCarContradictOnBothSides() {
    final Map<String, FillDetailsDO> car =
        car(fill("2026-05-02", 10_000), fill("2026-05-02", 10_050), fill("2026-05-09", 10_400));

    bothOrders(
        car,
        List.of(
            fill("2026-05-01", 10_000),
            fill("2026-05-01", 10_001),
            fill("2026-05-05", 10_049),
            fill("2026-05-05", 10_050),
            fill("2026-05-05", 10_400),
            fill("2026-05-05", 10_401)),
        NEW,
        contradicting("2026-05-02", 10_000),
        contradicting("2026-05-02", 10_050),
        NEW,
        NEW,
        contradicting("2026-05-09", 10_400));
  }

  @Test
  void onOneDayAnyKilometresFit() {
    bothOrders(
        car(fill("2026-05-02", 10_000)),
        List.of(fill("2026-05-02", 9_000), fill("2026-05-02", 11_000)),
        NEW,
        NEW);
  }

  @Test
  void whatIsRefusedDoesNotContradictTheOthers() {
    bothOrders(
        Map.of(),
        List.of(fill("2026-05-02", 99_000, null, 1), fill("2026-05-03", 10_000)),
        FUEL_MISSING,
        NEW);
  }

  @Test
  void anEntryWithoutAFuelGetsTheOneOfTheCar() {
    final List<FillEntryDO> entries =
        List.of(FillEntryDO.of(fill("2026-05-02", 10_000, null, 4_200)));

    final FillCheckDO check = comparison.compare(entries, Fuel.DIESEL, Map.of());

    assertThat(check.accepted().values())
        .containsExactly(fill("2026-05-02", 10_000, Fuel.DIESEL, 4_200));
    assertThat(comparison.compare(entries, null, Map.of()).findings())
        .containsExactly(FUEL_MISSING);
  }

  @Test
  void aDayIsFrom1900UntilTodayInBulgaria() {
    final FillFindingDO refused = FillFindingDO.invalid("filledOn");

    assertThat(
            check(
                    Map.of(),
                    fill("1899-12-31", 1),
                    fill("1900-01-01", 1),
                    fill("2026-12-31", 2),
                    fill("2027-01-01", 2))
                .findings())
        .containsExactly(refused, NEW, NEW, refused);
  }

  @Test
  void aFieldOutsideItsLimitsRefusesOnlyItsEntry() {
    final FillCheckDO check =
        comparison.compare(
            List.of(FillEntryDO.invalid("amountMilli"), FillEntryDO.of(fill("2026-05-02", 10_000))),
            null,
            Map.of());

    assertThat(check.findings()).containsExactly(FillFindingDO.invalid("amountMilli"), NEW);
    assertThat(check.isAllNew()).isFalse();
  }
}
