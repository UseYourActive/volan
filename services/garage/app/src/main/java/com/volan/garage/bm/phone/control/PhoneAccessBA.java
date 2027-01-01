package com.volan.garage.bm.phone.control;

import static com.volan.garage.generated.db.tables.TPhone.T_PHONE;

import com.volan.garage.bm.phone.entity.PhoneBE;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Record;

/** The queries on t_phone. */
@ApplicationScoped
public class PhoneAccessBA {

  private final DSLContext db;

  public PhoneAccessBA(final DSLContext db) {
    this.db = db;
  }

  /**
   * Until the transaction ends nobody else writes a phone; reading goes on. One registration can
   * touch the phones of two people, so locks on single rows could wait for each other in a circle.
   * Registering is rare and takes milliseconds.
   */
  public void letOthersWait() {
    db.execute("LOCK TABLE {0} IN SHARE ROW EXCLUSIVE MODE", T_PHONE);
  }

  public boolean belongsToAnother(final UUID phoneId, final String ownerId) {
    return db.fetchExists(T_PHONE, T_PHONE.PHONE_ID.eq(phoneId).and(T_PHONE.OWNER_ID.ne(ownerId)));
  }

  /**
   * @return how many phones were deleted, of this person or of others
   */
  public int deleteOthersWithTheAddressOf(final PhoneBE phone) {
    return db.deleteFrom(T_PHONE)
        .where(T_PHONE.ADDRESS.eq(phone.address()))
        .and(T_PHONE.PHONE_ID.ne(phone.id()))
        .execute();
  }

  public void save(final PhoneBE phone) {
    final var seenAt = phone.seenAt().atOffset(ZoneOffset.UTC);
    db.insertInto(T_PHONE)
        .set(T_PHONE.PHONE_ID, phone.id())
        .set(T_PHONE.OWNER_ID, phone.ownerId())
        .set(T_PHONE.ADDRESS, phone.address())
        .set(T_PHONE.SEEN_AT, seenAt)
        .onConflict(T_PHONE.PHONE_ID)
        .doUpdate()
        .set(T_PHONE.ADDRESS, phone.address())
        .set(T_PHONE.SEEN_AT, seenAt)
        .execute();
  }

  /**
   * The phone itself always stays, also when the clock went back.
   *
   * @return how many phones were deleted
   */
  public int deleteLongestUnseenBeside(final PhoneBE phone, final int most) {
    final var othersOfThisPerson =
        T_PHONE.OWNER_ID.eq(phone.ownerId()).and(T_PHONE.PHONE_ID.ne(phone.id()));
    return db.deleteFrom(T_PHONE)
        .where(
            T_PHONE.PHONE_ID.in(
                db.select(T_PHONE.PHONE_ID)
                    .from(T_PHONE)
                    .where(othersOfThisPerson)
                    .orderBy(T_PHONE.SEEN_AT.desc(), T_PHONE.PHONE_ID)
                    .offset(most - 1)))
        .execute();
  }

  /**
   * @return false when this person has no such phone
   */
  public boolean delete(final UUID phoneId, final String ownerId) {
    return db.deleteFrom(T_PHONE)
            .where(T_PHONE.PHONE_ID.eq(phoneId))
            .and(T_PHONE.OWNER_ID.eq(ownerId))
            .execute()
        == 1;
  }

  /**
   * @return false when the phone is gone or has another address by now
   */
  public boolean deleteWithAddress(final PhoneBE phone) {
    return db.deleteFrom(T_PHONE)
            .where(T_PHONE.PHONE_ID.eq(phone.id()))
            .and(T_PHONE.ADDRESS.eq(phone.address()))
            .execute()
        == 1;
  }

  public List<PhoneBE> listOf(final String ownerId) {
    return db.selectFrom(T_PHONE)
        .where(T_PHONE.OWNER_ID.eq(ownerId))
        .orderBy(T_PHONE.PHONE_ID)
        .fetch(PhoneAccessBA::toPhone);
  }

  public Optional<PhoneBE> find(final UUID phoneId, final String ownerId) {
    return db.selectFrom(T_PHONE)
        .where(T_PHONE.PHONE_ID.eq(phoneId))
        .and(T_PHONE.OWNER_ID.eq(ownerId))
        .fetchOptional(PhoneAccessBA::toPhone);
  }

  private static PhoneBE toPhone(final Record row) {
    return new PhoneBE(
        row.get(T_PHONE.PHONE_ID),
        row.get(T_PHONE.OWNER_ID),
        row.get(T_PHONE.ADDRESS),
        row.get(T_PHONE.SEEN_AT).toInstant());
  }
}
