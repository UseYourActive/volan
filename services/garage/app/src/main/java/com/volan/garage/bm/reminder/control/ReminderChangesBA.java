package com.volan.garage.bm.reminder.control;

import com.volan.commons.error.NotFoundException;
import com.volan.commons.messaging.Outbox;
import com.volan.garage.bm.alert.boundary.AlertBF;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.paper.boundary.PaperBF;
import com.volan.garage.bm.paper.entity.DeadlineDO;
import com.volan.garage.bm.paper.entity.DeadlineReason;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.reminder.entity.ReminderBE;
import com.volan.garage.bm.reminder.entity.ReminderErrorCode;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jboss.logging.Logger;

/** Every change of a reminder, each in one transaction. */
@ApplicationScoped
@Transactional
public class ReminderChangesBA {

  private static final Logger LOG = Logger.getLogger(ReminderChangesBA.class);

  private final ReminderAccessBA access;
  private final DueRemindersBA due;
  private final CarBF cars;
  private final PaperBF papers;
  private final Outbox outbox;
  private final AlertBF alerts;
  private final Clock clock;

  public ReminderChangesBA(
      final ReminderAccessBA access,
      final DueRemindersBA due,
      final CarBF cars,
      final PaperBF papers,
      final Outbox outbox,
      final AlertBF alerts,
      final Clock clock) {
    this.access = access;
    this.due = due;
    this.cars = cars;
    this.papers = papers;
    this.outbox = outbox;
    this.alerts = alerts;
    this.clock = clock;
  }

  /**
   * The reminders that one paper needs now, each with its event and a note for the phones. The car
   * is locked first, and only then the deadlines, the choice of its owner and the reminders made
   * before are read again. So none is made for a part that was paid a moment ago, and of several
   * copies of the service the second sees what the first has made.
   *
   * @throws com.volan.commons.error.BusinessException when the car is gone or archived meanwhile
   */
  public void make(final UUID paperId, final UUID carId, final String ownerId) {
    final CarBE car = cars.getForChange(carId, ownerId);
    final List<DeadlineDO> deadlines =
        papers.deadlinesOf(List.of(car)).stream()
            .filter(found -> found.paperId().equals(paperId))
            .toList();
    due.of(deadlines, Map.of(carId, ownerId))
        .forEach(needed -> make(needed.deadline(), needed.step(), ownerId));
  }

  private void make(final DeadlineDO found, final int step, final String ownerId) {
    final ReminderBE reminder =
        new ReminderBE(
            UUID.randomUUID(),
            found.carId(),
            found.paperId(),
            found.deadline(),
            step,
            clock.instant(),
            null);
    if (access.insert(reminder)) {
      outbox.append(
          "ReminderDue", found.carId().toString(), Payload.of(reminder.id(), ownerId, found));
      alerts.wakePhonesOf(ownerId);
      LOG.infof("ReminderDue: reminder %s of paper %s", reminder.id(), found.paperId());
    }
  }

  /** Again keeps the first moment. */
  public void markSeen(final UUID reminderId, final String ownerId) {
    final ReminderBE reminder = access.find(reminderId).orElseThrow(() -> notFound(reminderId));
    checkOwner(reminder, ownerId);
    access.markSeen(reminderId, clock.instant());
  }

  /** Also an archived car has its reminders. */
  private void checkOwner(final ReminderBE reminder, final String ownerId) {
    try {
      cars.get(reminder.carId(), ownerId);
    } catch (final NotFoundException _) {
      throw notFound(reminder.id());
    }
  }

  /** The same for a reminder of somebody else: that it exists is not said. */
  private static NotFoundException notFound(final UUID reminderId) {
    return new NotFoundException(
        ReminderErrorCode.REMINDER_NOT_FOUND, "There is no reminder " + reminderId);
  }

  /**
   * What other services read, described in api-management/offered/events. Neither name nor plate:
   * both are personal.
   */
  record Payload(
      UUID reminderId,
      String ownerId,
      UUID carId,
      UUID paperId,
      PaperKind kind,
      DeadlineReason reason,
      LocalDate dueOn,
      LocalDate validUntil,
      int daysLeft) {

    private static Payload of(final UUID reminderId, final String ownerId, final DeadlineDO found) {
      return new Payload(
          reminderId,
          ownerId,
          found.carId(),
          found.paperId(),
          found.kind(),
          found.deadline().reason(),
          found.deadline().dueOn(),
          found.place().validUntil(),
          found.daysLeft());
    }
  }
}
