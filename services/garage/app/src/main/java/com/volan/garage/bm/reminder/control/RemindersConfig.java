package com.volan.garage.bm.reminder.control;

import io.smallrye.config.ConfigMapping;
import java.util.List;

/** {@link ReminderStepBA} checks it. */
@ConfigMapping(prefix = "reminders")
public interface RemindersConfig {

  /** So many days before a deadline a reminder is made, in any order. */
  List<Integer> days();
}
