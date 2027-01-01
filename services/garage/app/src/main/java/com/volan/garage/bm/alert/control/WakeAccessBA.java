package com.volan.garage.bm.alert.control;

import static com.volan.garage.generated.db.tables.TWake.T_WAKE;
import static org.jooq.impl.DSL.coalesce;
import static org.jooq.impl.DSL.min;
import static org.jooq.impl.DSL.val;

import com.volan.garage.bm.alert.entity.WakeBE;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;

/** The queries on t_wake. */
@ApplicationScoped
public class WakeAccessBA {

  private final DSLContext db;

  public WakeAccessBA(final DSLContext db) {
    this.db = db;
  }

  public void insert(final WakeBE wake, final Instant now) {
    db.insertInto(T_WAKE)
        .set(T_WAKE.WAKE_ID, wake.id())
        .set(T_WAKE.PHONE_ID, wake.phoneId())
        .set(T_WAKE.OWNER_ID, wake.ownerId())
        .set(T_WAKE.TRIES, wake.tries())
        .set(T_WAKE.CREATED_AT, utc(now))
        .set(T_WAKE.NEXT_TRY_AT, utc(now))
        .execute();
  }

  /** The one that is due longest. Nobody else gets it before the given moment. */
  public Optional<WakeBE> takeNext(final Instant now, final Instant mineUntil) {
    return db.update(T_WAKE)
        .set(T_WAKE.NEXT_TRY_AT, utc(mineUntil))
        .set(T_WAKE.TRIES, T_WAKE.TRIES.plus(1))
        .where(
            T_WAKE.WAKE_ID.eq(
                db.select(T_WAKE.WAKE_ID)
                    .from(T_WAKE)
                    .where(T_WAKE.NEXT_TRY_AT.le(utc(now)))
                    .orderBy(T_WAKE.NEXT_TRY_AT, T_WAKE.WAKE_ID)
                    .limit(1)
                    .forUpdate()
                    .skipLocked()))
        .returning()
        .fetchOptional(
            row -> new WakeBE(row.getWakeId(), row.getPhoneId(), row.getOwnerId(), row.getTries()));
  }

  public void delete(final UUID wakeId) {
    db.deleteFrom(T_WAKE).where(T_WAKE.WAKE_ID.eq(wakeId)).execute();
  }

  public void deleteOf(final String ownerId) {
    db.deleteFrom(T_WAKE).where(T_WAKE.OWNER_ID.eq(ownerId)).execute();
  }

  /**
   * @return how many were deleted
   */
  public int deleteFromBefore(final Instant moment) {
    return db.deleteFrom(T_WAKE).where(T_WAKE.CREATED_AT.lt(utc(moment))).execute();
  }

  /** The moment of the first failure stays. */
  public void postpone(final UUID wakeId, final Instant now, final Instant nextTry) {
    db.update(T_WAKE)
        .set(T_WAKE.NEXT_TRY_AT, utc(nextTry))
        .set(T_WAKE.FAILING_SINCE, coalesce(T_WAKE.FAILING_SINCE, val(utc(now))))
        .where(T_WAKE.WAKE_ID.eq(wakeId))
        .execute();
  }

  public void forgetFailures() {
    db.update(T_WAKE)
        .setNull(T_WAKE.FAILING_SINCE)
        .where(T_WAKE.FAILING_SINCE.isNotNull())
        .execute();
  }

  public Optional<Instant> failingSince() {
    return db.select(min(T_WAKE.FAILING_SINCE))
        .from(T_WAKE)
        .fetchOptional(0, OffsetDateTime.class)
        .map(OffsetDateTime::toInstant);
  }

  private static OffsetDateTime utc(final Instant moment) {
    return moment.atOffset(ZoneOffset.UTC);
  }
}
