package com.volan.garage.bm.fill.control;

import static java.util.Comparator.comparing;
import static java.util.Comparator.naturalOrder;
import static java.util.Comparator.nullsLast;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillCheckDO;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.bm.fill.entity.FillFindingDO;
import com.volan.garage.bm.fill.entity.FillReadingDO;
import com.volan.garage.utils.Sha256;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Says of each entry of an import whether it is new, already there or refused. It asks nobody: the
 * fills of the car are handed in, so a thousand entries need one query.
 */
@ApplicationScoped
public class FillComparisonBA {

  /** By everything a fill says, so the order in which the entries were sent decides nothing. */
  private static final Comparator<Wish> OLDEST_FIRST =
      comparing(
              Wish::details,
              comparing(FillDetailsDO::filledOn)
                  .thenComparing(FillDetailsDO::odometerKm)
                  .thenComparing(FillDetailsDO::amountMilli)
                  .thenComparing(FillDetailsDO::fuel, nullsLast(naturalOrder()))
                  .thenComparing(FillDetailsDO::totalCents)
                  .thenComparing(FillDetailsDO::full)
                  .thenComparing(FillDetailsDO::missedBefore))
          .thenComparing(Wish::equalNumber, nullsLast(naturalOrder()));

  /** As the contract names it. */
  private static final String NUMBER_FIELD = "equalNumber";

  private final FillDayBA day;

  public FillComparisonBA(final FillDayBA day) {
    this.day = day;
  }

  /**
   * @param ofTheCar the fuel for entries without one, or null
   * @param there all fills of the car by their idempotency key
   */
  public FillCheckDO compare(
      final List<FillEntryDO> entries,
      final Fuel ofTheCar,
      final Map<String, FillDetailsDO> there) {
    final FillFindingDO[] findings = new FillFindingDO[entries.size()];
    final List<Wish> wishes = new ArrayList<>();
    for (int i = 0; i < findings.length; i++) {
      final FillEntryDO entry = entries.get(i);
      final String invalid = invalidField(entry);
      if (invalid == null) {
        wishes.add(new Wish(i, entry.details().withFuelIfMissing(ofTheCar), entry.equalNumber()));
      } else {
        findings[i] = FillFindingDO.invalid(invalid);
      }
    }
    wishes.sort(OLDEST_FIRST);
    final Known known = new Known(there);
    for (final Wish wish : wishes) {
      findings[wish.index()] = known.judge(wish);
    }
    return new FillCheckDO(Arrays.asList(findings), known.accepted);
  }

  private String invalidField(final FillEntryDO entry) {
    if (entry.invalidField() != null) {
      return entry.invalidField();
    }
    return day.refusal(entry.details().filledOn()).isPresent() ? FillDayBA.FIELD : null;
  }

  /**
   * @param index the place in the request
   * @param equalNumber as it was sent, or null
   */
  private record Wish(int index, FillDetailsDO details, Integer equalNumber) {}

  /** What makes two fills the same. Fuel and price can depend on what was chosen at the import. */
  private record Same(LocalDate filledOn, int odometerKm, int amountMilli) {

    static Same of(final FillDetailsDO fill) {
      return new Same(fill.filledOn(), fill.odometerKm(), fill.amountMilli());
    }

    /**
     * It is stored with the fill and finds it again after it was changed. So it must never be made
     * in another way: the same file would then bring all changed fills once more.
     *
     * @param number 1 for the first of several equal entries
     */
    String key(final int number) {
      return Sha256.of(
          "import|FILLS|" + filledOn + "|" + odometerKm + "|" + amountMilli + "|" + number);
    }
  }

  /** The fills of the car, and the new ones accepted so far. */
  private static final class Known {

    private final Map<String, FillDetailsDO> there;
    private final Map<Same, Integer> thereOfEach = new HashMap<>();
    private final Map<Same, Integer> sentOfEach = new HashMap<>();
    private final Readings readings;
    private final Map<String, FillDetailsDO> accepted = new LinkedHashMap<>();

    Known(final Map<String, FillDetailsDO> there) {
      this.there = there;
      there.values().forEach(fill -> thereOfEach.merge(Same.of(fill), 1, Integer::sum));
      this.readings = new Readings(there.values());
    }

    FillFindingDO judge(final Wish wish) {
      final FillDetailsDO wanted = wish.details();
      final Same same = Same.of(wanted);
      // One that says its number keeps it, also when those before it are not sent again
      final int number =
          wish.equalNumber() == null ? sentOfEach.merge(same, 1, Integer::sum) : wish.equalNumber();
      final String key = same.key(number);
      if (number <= thereOfEach.getOrDefault(same, 0) || there.containsKey(key)) {
        return FillFindingDO.ALREADY_THERE;
      }
      if (accepted.containsKey(key)) {
        return FillFindingDO.invalid(NUMBER_FIELD);
      }
      if (wanted.fuel() == null) {
        return FillFindingDO.FUEL_MISSING;
      }
      final FillReadingDO other = readings.contradicting(wanted);
      if (other != null) {
        return FillFindingDO.contradicting(other);
      }
      readings.add(wanted);
      accepted.put(key, wanted);
      return FillFindingDO.newWith(number);
    }
  }

  /**
   * The smallest and largest kilometres of each day. A later day never has fewer than an earlier
   * one, so only the nearest day before and after can contradict.
   */
  private static final class Readings {

    private final TreeMap<LocalDate, Range> days = new TreeMap<>();

    Readings(final Collection<FillDetailsDO> fills) {
      fills.forEach(this::add);
    }

    void add(final FillDetailsDO fill) {
      final int km = fill.odometerKm();
      days.merge(fill.filledOn(), new Range(km, km), Range::with);
    }

    /** Null when the kilometres fit. */
    FillReadingDO contradicting(final FillDetailsDO wanted) {
      final var before = days.lowerEntry(wanted.filledOn());
      if (before != null && before.getValue().highestKm() > wanted.odometerKm()) {
        return new FillReadingDO(before.getKey(), before.getValue().highestKm());
      }
      final var after = days.higherEntry(wanted.filledOn());
      if (after != null && after.getValue().lowestKm() < wanted.odometerKm()) {
        return new FillReadingDO(after.getKey(), after.getValue().lowestKm());
      }
      return null;
    }
  }

  private record Range(int lowestKm, int highestKm) {

    Range with(final Range other) {
      return new Range(Math.min(lowestKm, other.lowestKm), Math.max(highestKm, other.highestKm));
    }
  }
}
