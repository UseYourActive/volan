package com.volan.garage.bm.reminder.control;

import io.quarkus.runtime.Startup;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.HashSet;
import java.util.List;
import java.util.OptionalInt;

/**
 * Which reminder belongs to how many days are left. Made at the start: with steps that make no
 * sense the service does not start, because nobody would notice that a reminder is missing.
 */
@Startup
@ApplicationScoped
public class ReminderStepBA {

  /** Who did not hear about the end in this time is not told any more. */
  private static final int DAYS_AFTER_THE_END = 30;

  private static final int LARGEST_STEP = 365;

  private final List<Integer> steps;

  public ReminderStepBA(final RemindersConfig config) {
    steps = config.days().stream().sorted().toList();
    if (steps.isEmpty()
        || new HashSet<>(steps).size() != steps.size()
        || steps.getFirst() < 1
        || steps.getLast() > LARGEST_STEP) {
      throw new IllegalStateException(
          "reminders.days must be different numbers from 1 to "
              + LARGEST_STEP
              + ", but is "
              + config.days());
    }
  }

  /**
   * The smallest step that is not smaller than the days left, so a larger one that was slept
   * through is not made up. On the day of the deadline and after it, that is the last step.
   *
   * @param daysLeft negative after the deadline
   * @return empty when it is too early, or too late
   */
  public OptionalInt stepFor(final int daysLeft) {
    if (daysLeft < -DAYS_AFTER_THE_END) {
      return OptionalInt.empty();
    }
    return steps.stream().mapToInt(Integer::intValue).filter(step -> step >= daysLeft).findFirst();
  }
}
