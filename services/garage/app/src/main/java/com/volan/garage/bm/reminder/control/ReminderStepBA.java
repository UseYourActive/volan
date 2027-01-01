package com.volan.garage.bm.reminder.control;

import com.volan.garage.bm.reminder.entity.TimeOnDO;
import io.quarkus.runtime.Startup;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.OptionalInt;

/**
 * Which reminder a deadline needs, and which times are offered. Made at the start: with times that
 * make no sense the service does not start, because nobody would notice that a reminder is missing.
 */
@Startup
@ApplicationScoped
public class ReminderStepBA {

  /** Who did not hear about the end in this time is not told any more. */
  private static final int DAYS_AFTER_THE_END = 30;

  private static final int LARGEST_STEP = 365;

  private final List<Integer> offered;

  public ReminderStepBA(final RemindersConfig config) {
    offered = config.days().stream().sorted(Comparator.reverseOrder()).toList();
    if (offered.isEmpty()
        || new HashSet<>(offered).size() != offered.size()
        || offered.getLast() < 1
        || offered.getFirst() > LARGEST_STEP) {
      throw new IllegalStateException(
          "reminders.days must be different numbers from 1 to "
              + LARGEST_STEP
              + ", but is "
              + config.days());
    }
  }

  /** In days before a deadline, the largest first. */
  public List<Integer> offered() {
    return offered;
  }

  /**
   * The smallest time that is not smaller than the days left, so a larger one that was slept
   * through is not made up. On the day of the deadline and after it, that is the last one.
   *
   * <p>A deadline that was announced before is not announced again for a larger time, nor for one
   * that was switched on only after its day. These are left out before the smallest is taken:
   * otherwise one that was switched on too late would hide a larger one that was slept through.
   *
   * @param daysLeft until dueOn, negative after it
   * @param on the times that are on for the owner
   * @param made the steps of this deadline that were made before
   * @return empty when nothing is to be made
   */
  public OptionalInt stepFor(
      final LocalDate dueOn,
      final int daysLeft,
      final Collection<TimeOnDO> on,
      final Collection<Integer> made) {
    if (daysLeft < -DAYS_AFTER_THE_END) {
      return OptionalInt.empty();
    }
    final OptionalInt last = made.stream().mapToInt(Integer::intValue).min();
    return on.stream()
        .filter(time -> time.days() >= daysLeft)
        .filter(
            time -> last.isEmpty() || (time.days() < last.getAsInt() && wasOnInTime(time, dueOn)))
        .mapToInt(TimeOnDO::days)
        .min();
  }

  /** The same day is in time. */
  private static boolean wasOnInTime(final TimeOnDO time, final LocalDate dueOn) {
    return time.onSince() == null || !dueOn.minusDays(time.days()).isBefore(time.onSince());
  }
}
