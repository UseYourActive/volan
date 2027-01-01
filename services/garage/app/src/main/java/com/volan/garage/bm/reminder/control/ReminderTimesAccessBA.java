package com.volan.garage.bm.reminder.control;

import static com.volan.garage.generated.db.tables.TReminderChoice.T_REMINDER_CHOICE;
import static com.volan.garage.generated.db.tables.TReminderChoiceTime.T_REMINDER_CHOICE_TIME;
import static com.volan.garage.generated.db.tables.TReminderTimeAdded.T_REMINDER_TIME_ADDED;
import static org.jooq.impl.DSL.any;

import com.volan.garage.bm.reminder.entity.ReminderTimeBE;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jooq.DSLContext;

/** The queries on the times of reminders that people chose, and on when a time was added. */
@ApplicationScoped
public class ReminderTimesAccessBA {

  private final DSLContext db;

  public ReminderTimesAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** Since when a time is there, by its days. One that was there from the beginning is missing. */
  public Map<Integer, Instant> findAdded() {
    return db.selectFrom(T_REMINDER_TIME_ADDED)
        .fetchMap(
            T_REMINDER_TIME_ADDED.DAYS, row -> row.get(T_REMINDER_TIME_ADDED.ADDED_AT).toInstant());
  }

  /**
   * In one query, however many people there are.
   *
   * @return the times that are on for each, in no particular order; who never chose is missing
   */
  public Map<String, List<ReminderTimeBE>> findChoices(final Collection<String> ownerIds) {
    final Map<String, List<ReminderTimeBE>> choices = new HashMap<>();
    db.select(
            T_REMINDER_CHOICE.OWNER_ID,
            T_REMINDER_CHOICE_TIME.DAYS,
            T_REMINDER_CHOICE_TIME.ON_SINCE)
        .from(T_REMINDER_CHOICE)
        .leftJoin(T_REMINDER_CHOICE_TIME)
        .on(T_REMINDER_CHOICE_TIME.OWNER_ID.eq(T_REMINDER_CHOICE.OWNER_ID))
        .where(T_REMINDER_CHOICE.OWNER_ID.eq(any(ownerIds.toArray(String[]::new))))
        .forEach(
            row -> {
              final List<ReminderTimeBE> times =
                  choices.computeIfAbsent(
                      row.get(T_REMINDER_CHOICE.OWNER_ID), _ -> new ArrayList<>());
              final Integer days = row.get(T_REMINDER_CHOICE_TIME.DAYS);
              // Without any time that is on, the join gives one row without days
              if (days != null) {
                final OffsetDateTime onSince = row.get(T_REMINDER_CHOICE_TIME.ON_SINCE);
                times.add(new ReminderTimeBE(days, onSince == null ? null : onSince.toInstant()));
              }
            });
    return choices;
  }

  /**
   * Waits for another first choice of this person that is being saved.
   *
   * @return false when this person chose before
   */
  public boolean insertPerson(final String ownerId) {
    return db.insertInto(T_REMINDER_CHOICE)
            .set(T_REMINDER_CHOICE.OWNER_ID, ownerId)
            .onConflictDoNothing()
            .execute()
        == 1;
  }

  /** Until the transaction ends nobody else changes the choice of this person. */
  public void lockPerson(final String ownerId) {
    db.selectFrom(T_REMINDER_CHOICE)
        .where(T_REMINDER_CHOICE.OWNER_ID.eq(ownerId))
        .forUpdate()
        .execute();
  }

  public void deleteOthersThan(final Collection<Integer> days, final String ownerId) {
    db.deleteFrom(T_REMINDER_CHOICE_TIME)
        .where(T_REMINDER_CHOICE_TIME.OWNER_ID.eq(ownerId))
        .and(T_REMINDER_CHOICE_TIME.DAYS.notIn(days))
        .execute();
  }

  /** One that is there already stays as it is. */
  public void insert(final Collection<ReminderTimeBE> times, final String ownerId) {
    for (final ReminderTimeBE time : times) {
      db.insertInto(T_REMINDER_CHOICE_TIME)
          .set(T_REMINDER_CHOICE_TIME.OWNER_ID, ownerId)
          .set(T_REMINDER_CHOICE_TIME.DAYS, time.days())
          .set(
              T_REMINDER_CHOICE_TIME.ON_SINCE,
              time.onSince() == null ? null : time.onSince().atOffset(ZoneOffset.UTC))
          .onConflictDoNothing()
          .execute();
    }
  }
}
