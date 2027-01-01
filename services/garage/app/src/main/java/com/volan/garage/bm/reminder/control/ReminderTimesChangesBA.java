package com.volan.garage.bm.reminder.control;

import com.volan.commons.error.InvalidFieldException;
import com.volan.garage.bm.reminder.entity.ReminderTimeBE;
import com.volan.garage.bm.reminder.entity.ReminderTimesDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** The change of the times at which a person is reminded, in one transaction. */
@ApplicationScoped
@Transactional
public class ReminderTimesChangesBA {

  private final ReminderTimesAccessBA access;
  private final ReminderTimesBA times;
  private final ReminderStepBA steps;
  private final Clock clock;

  public ReminderTimesChangesBA(
      final ReminderTimesAccessBA access,
      final ReminderTimesBA times,
      final ReminderStepBA steps,
      final Clock clock) {
    this.access = access;
    this.times = times;
    this.steps = steps;
    this.clock = clock;
  }

  /**
   * A time that stays on keeps the moment since when it is on, so a repeat changes nothing.
   *
   * @param daysBefore in any order; it can hold null
   * @throws InvalidFieldException when one is not offered or is there twice
   */
  public ReminderTimesDO replace(final List<Integer> daysBefore, final String ownerId) {
    final Set<Integer> chosen = checked(daysBefore);
    final Map<Integer, ReminderTimeBE> before =
        lockAndRead(ownerId).stream().collect(Collectors.toMap(ReminderTimeBE::days, time -> time));
    // The database keeps microseconds
    final Instant now = clock.instant().truncatedTo(ChronoUnit.MICROS);
    access.deleteOthersThan(chosen, ownerId);
    access.insert(
        chosen.stream()
            .map(days -> before.getOrDefault(days, new ReminderTimeBE(days, now)))
            .toList(),
        ownerId);
    return times.withThoseOn(chosen);
  }

  private Set<Integer> checked(final List<Integer> daysBefore) {
    final Set<Integer> chosen = new HashSet<>(daysBefore);
    if (chosen.size() != daysBefore.size() || !steps.offered().containsAll(chosen)) {
      throw new InvalidFieldException(
          "daysBefore", "must be different numbers of these: " + steps.offered());
    }
    return chosen;
  }

  private List<ReminderTimeBE> lockAndRead(final String ownerId) {
    if (access.insertPerson(ownerId)) {
      return times.ofWhoeverNeverChose();
    }
    access.lockPerson(ownerId);
    return access.findChoices(List.of(ownerId)).get(ownerId);
  }
}
