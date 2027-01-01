package com.volan.garage.bm.reminder.control;

import static com.volan.garage.generated.db.tables.TReminder.T_REMINDER;
import static org.jooq.impl.DSL.any;

import com.volan.garage.bm.paper.entity.DeadlineReason;
import com.volan.garage.bm.paper.entity.PaperDeadlineDO;
import com.volan.garage.bm.reminder.entity.ReminderBE;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Record;

/** The queries on t_reminder. None asks whose a reminder is: the door to cars knows that. */
@ApplicationScoped
public class ReminderAccessBA {

  private final DSLContext db;

  public ReminderAccessBA(final DSLContext db) {
    this.db = db;
  }

  /**
   * The unique key decides, not a look before.
   *
   * @return false when this step of the deadline was made before; then nothing was written
   */
  public boolean insert(final ReminderBE reminder) {
    return db.insertInto(T_REMINDER)
            .set(T_REMINDER.REMINDER_ID, reminder.id())
            .set(T_REMINDER.CAR_ID, reminder.carId())
            .set(T_REMINDER.PAPER_ID, reminder.paperId())
            .set(T_REMINDER.REASON, reminder.deadline().reason().name())
            .set(T_REMINDER.DUE_ON, reminder.deadline().dueOn())
            .set(T_REMINDER.STEP, reminder.step())
            .set(T_REMINDER.CREATED_AT, reminder.createdAt().atOffset(ZoneOffset.UTC))
            .onConflict(T_REMINDER.PAPER_ID, T_REMINDER.REASON, T_REMINDER.DUE_ON, T_REMINDER.STEP)
            .doNothing()
            .execute()
        == 1;
  }

  public Optional<ReminderBE> find(final UUID reminderId) {
    return db.selectFrom(T_REMINDER)
        .where(T_REMINDER.REMINDER_ID.eq(reminderId))
        .fetchOptional(ReminderAccessBA::toReminder);
  }

  /** Also those of deadlines that are gone, in no particular order. */
  public List<ReminderBE> findOf(final Collection<UUID> paperIds) {
    return db.selectFrom(T_REMINDER)
        .where(T_REMINDER.PAPER_ID.eq(any(paperIds.toArray(UUID[]::new))))
        .fetch(ReminderAccessBA::toReminder);
  }

  /** The first moment stays. */
  public void markSeen(final UUID reminderId, final Instant moment) {
    db.update(T_REMINDER)
        .set(T_REMINDER.SEEN_AT, moment.atOffset(ZoneOffset.UTC))
        .where(T_REMINDER.REMINDER_ID.eq(reminderId))
        .and(T_REMINDER.SEEN_AT.isNull())
        .execute();
  }

  private static ReminderBE toReminder(final Record row) {
    final OffsetDateTime seenAt = row.get(T_REMINDER.SEEN_AT);
    return new ReminderBE(
        row.get(T_REMINDER.REMINDER_ID),
        row.get(T_REMINDER.CAR_ID),
        row.get(T_REMINDER.PAPER_ID),
        new PaperDeadlineDO(
            row.get(T_REMINDER.DUE_ON), DeadlineReason.valueOf(row.get(T_REMINDER.REASON))),
        row.get(T_REMINDER.STEP),
        row.get(T_REMINDER.CREATED_AT).toInstant(),
        seenAt == null ? null : seenAt.toInstant());
  }
}
