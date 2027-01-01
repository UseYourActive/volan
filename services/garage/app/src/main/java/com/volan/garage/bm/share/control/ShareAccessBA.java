package com.volan.garage.bm.share.control;

import static com.volan.garage.generated.db.tables.TCarShare.T_CAR_SHARE;

import com.volan.garage.bm.share.entity.ShareBE;
import com.volan.garage.bm.share.entity.ShareDetailsDO;
import com.volan.garage.bm.share.entity.ShareRight;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Record;

/**
 * The queries on t_car_share. Each one asks for the car, whose owner was checked before, or for the
 * person who has it, or for a code.
 */
@ApplicationScoped
public class ShareAccessBA {

  private final DSLContext db;

  public ShareAccessBA(final DSLContext db) {
    this.db = db;
  }

  public void insert(final ShareBE share, final String idempotencyKey, final String codeHash) {
    db.insertInto(T_CAR_SHARE)
        .set(T_CAR_SHARE.SHARE_ID, share.id())
        .set(T_CAR_SHARE.CAR_ID, share.carId())
        .set(T_CAR_SHARE.IDEMPOTENCY_KEY, idempotencyKey)
        .set(T_CAR_SHARE.NAME, share.details().name())
        .set(T_CAR_SHARE.SHARE_RIGHT, share.details().right().name())
        .set(T_CAR_SHARE.CODE_HASH, codeHash)
        .set(T_CAR_SHARE.EXPIRES_AT, utc(share.expiresAt()))
        .execute();
  }

  public boolean knowsKey(final UUID carId, final String idempotencyKey) {
    return db.fetchExists(
        T_CAR_SHARE,
        T_CAR_SHARE.CAR_ID.eq(carId).and(T_CAR_SHARE.IDEMPOTENCY_KEY.eq(idempotencyKey)));
  }

  /** The codes that wait and the people who have the car, in the order they were made. */
  public List<ShareBE> findOpen(final UUID carId, final Instant now) {
    return db.selectFrom(T_CAR_SHARE)
        .where(T_CAR_SHARE.CAR_ID.eq(carId))
        .and(isOpen(now))
        // Each code works equally long
        .orderBy(T_CAR_SHARE.EXPIRES_AT, T_CAR_SHARE.SHARE_ID)
        .fetch(ShareAccessBA::toShare);
  }

  public int countOpen(final UUID carId, final Instant now) {
    return db.fetchCount(T_CAR_SHARE, T_CAR_SHARE.CAR_ID.eq(carId).and(isOpen(now)));
  }

  /**
   * @return empty when this car has no such open sharing
   */
  public Optional<ShareBE> change(
      final UUID shareId, final UUID carId, final ShareDetailsDO details, final Instant now) {
    return db.update(T_CAR_SHARE)
        .set(T_CAR_SHARE.NAME, details.name())
        .set(T_CAR_SHARE.SHARE_RIGHT, details.right().name())
        .where(isOf(shareId, carId))
        .and(isOpen(now))
        .returning()
        .fetchOptional(ShareAccessBA::toShare);
  }

  /** Who made the code is not asked: whoever has it may use it. */
  public Optional<ShareBE> findWaiting(final String codeHash, final Instant now) {
    return db.selectFrom(T_CAR_SHARE)
        .where(T_CAR_SHARE.CODE_HASH.eq(codeHash))
        .and(isWaiting(now))
        .fetchOptional(ShareAccessBA::toShare);
  }

  public boolean hasCar(final UUID carId, final String personId) {
    return db.fetchExists(T_CAR_SHARE, isHadBy(carId, personId));
  }

  public void takeOver(final UUID shareId, final String personId, final Instant now) {
    db.update(T_CAR_SHARE)
        .set(T_CAR_SHARE.PERSON_ID, personId)
        .set(T_CAR_SHARE.TAKEN_AT, utc(now))
        .where(T_CAR_SHARE.SHARE_ID.eq(shareId))
        .execute();
  }

  /**
   * @return false when this person does not have the car
   */
  public boolean endFor(final UUID carId, final String personId, final Instant now) {
    return db.update(T_CAR_SHARE)
            .set(T_CAR_SHARE.ENDED_AT, utc(now))
            .where(isHadBy(carId, personId))
            .execute()
        == 1;
  }

  /**
   * @return false when nobody has the car by this sharing
   */
  public boolean end(final UUID shareId, final UUID carId, final Instant now) {
    return db.update(T_CAR_SHARE)
            .set(T_CAR_SHARE.ENDED_AT, utc(now))
            .where(isOf(shareId, carId))
            .and(isInUse())
            .execute()
        == 1;
  }

  /**
   * @return false when this car has no such code that nobody used
   */
  public boolean deleteUnused(final UUID shareId, final UUID carId) {
    return db.deleteFrom(T_CAR_SHARE)
            .where(isOf(shareId, carId))
            .and(T_CAR_SHARE.PERSON_ID.isNull())
            .execute()
        == 1;
  }

  /** Nothing is kept of a person who never came. */
  public void deleteRunOut(final UUID carId, final Instant now) {
    db.deleteFrom(T_CAR_SHARE)
        .where(T_CAR_SHARE.CAR_ID.eq(carId))
        .and(T_CAR_SHARE.PERSON_ID.isNull())
        .and(T_CAR_SHARE.EXPIRES_AT.le(utc(now)))
        .execute();
  }

  private static Condition isOf(final UUID shareId, final UUID carId) {
    return T_CAR_SHARE.SHARE_ID.eq(shareId).and(T_CAR_SHARE.CAR_ID.eq(carId));
  }

  private static Condition isHadBy(final UUID carId, final String personId) {
    return T_CAR_SHARE.CAR_ID.eq(carId).and(T_CAR_SHARE.PERSON_ID.eq(personId)).and(isInUse());
  }

  private static Condition isOpen(final Instant now) {
    return isWaiting(now).or(isInUse());
  }

  private static Condition isWaiting(final Instant now) {
    return T_CAR_SHARE.PERSON_ID.isNull().and(T_CAR_SHARE.EXPIRES_AT.gt(utc(now)));
  }

  private static Condition isInUse() {
    return T_CAR_SHARE.PERSON_ID.isNotNull().and(T_CAR_SHARE.ENDED_AT.isNull());
  }

  private static OffsetDateTime utc(final Instant moment) {
    return moment.atOffset(ZoneOffset.UTC);
  }

  private static ShareBE toShare(final Record row) {
    final OffsetDateTime takenAt = row.get(T_CAR_SHARE.TAKEN_AT);
    return new ShareBE(
        row.get(T_CAR_SHARE.SHARE_ID),
        row.get(T_CAR_SHARE.CAR_ID),
        new ShareDetailsDO(
            row.get(T_CAR_SHARE.NAME), ShareRight.valueOf(row.get(T_CAR_SHARE.SHARE_RIGHT))),
        row.get(T_CAR_SHARE.EXPIRES_AT).toInstant(),
        takenAt == null ? null : takenAt.toInstant());
  }
}
