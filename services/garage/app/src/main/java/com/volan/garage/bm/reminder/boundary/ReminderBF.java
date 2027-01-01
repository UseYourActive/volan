package com.volan.garage.bm.reminder.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.reminder.control.OpenRemindersBA;
import com.volan.garage.bm.reminder.control.ReminderAccessBA;
import com.volan.garage.bm.reminder.control.ReminderChangesBA;
import com.volan.garage.bm.reminder.control.ReminderTimesBA;
import com.volan.garage.bm.reminder.control.ReminderTimesChangesBA;
import com.volan.garage.bm.reminder.entity.OpenReminderDO;
import com.volan.garage.bm.reminder.entity.ReminderTimesDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/** The only door to reminders. */
@ApplicationScoped
public class ReminderBF {

  private final CarBF cars;
  private final PaperBF papers;
  private final ReminderAccessBA access;
  private final OpenRemindersBA open;
  private final ReminderChangesBA changes;
  private final ReminderTimesBA times;
  private final ReminderTimesChangesBA timesChanges;

  public ReminderBF(
      final CarBF cars,
      final PaperBF papers,
      final ReminderAccessBA access,
      final OpenRemindersBA open,
      final ReminderChangesBA changes,
      final ReminderTimesBA times,
      final ReminderTimesChangesBA timesChanges) {
    this.cars = cars;
    this.papers = papers;
    this.access = access;
    this.open = open;
    this.changes = changes;
    this.times = times;
    this.timesChanges = timesChanges;
  }

  /** What this person has not seen, over all cars in use, the soonest deadline first. */
  public List<OpenReminderDO> listOpen(final String ownerId) {
    final List<DeadlineDO> deadlines = papers.deadlinesOf(cars.listInUse(ownerId));
    return open.of(
        deadlines, access.findOf(deadlines.stream().map(DeadlineDO::paperId).distinct().toList()));
  }

  /**
   * @throws com.volan.commons.error.NotFoundException when this person has no such reminder
   */
  public void markSeen(final UUID reminderId, final String ownerId) {
    changes.markSeen(reminderId, ownerId);
  }

  /** How many days before a deadline this person is reminded. */
  public ReminderTimesDO timesOf(final String ownerId) {
    return times.of(ownerId);
  }

  /**
   * The whole choice at once. Reminders that were made stay.
   *
   * @param daysBefore in any order, empty for no reminder at all
   * @return the choice as it is now
   * @throws com.volan.commons.error.InvalidFieldException when one is not offered or is there twice
   */
  public ReminderTimesDO replaceTimes(final List<Integer> daysBefore, final String ownerId) {
    return timesChanges.replace(daysBefore, ownerId);
  }
}
