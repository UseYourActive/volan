package com.volan.garage.bm.reminder.control;

import io.smallrye.config.ConfigMapping;
import java.time.ZoneId;
import java.util.List;

/** {@link ReminderStepBA} checks the days. */
@ConfigMapping(prefix = "reminders")
public interface RemindersConfig {

  /** The times that are offered: so many days before a deadline, in any order. */
  List<Integer> days();

  /** Whose calendar says on which day a time was switched on. */
  ZoneId timeZone();
}
