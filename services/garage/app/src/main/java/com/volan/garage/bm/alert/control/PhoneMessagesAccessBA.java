package com.volan.garage.bm.alert.control;

import static com.volan.garage.generated.db.tables.TPhoneMessages.T_PHONE_MESSAGES;

import jakarta.enterprise.context.ApplicationScoped;
import org.jooq.DSLContext;

/** The queries on t_phone_messages. */
@ApplicationScoped
public class PhoneMessagesAccessBA {

  private final DSLContext db;

  public PhoneMessagesAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** True for whoever never chose. */
  public boolean wantedBy(final String personId) {
    return db.select(T_PHONE_MESSAGES.WANTED)
        .from(T_PHONE_MESSAGES)
        .where(T_PHONE_MESSAGES.PERSON_ID.eq(personId))
        .fetchOptional(T_PHONE_MESSAGES.WANTED)
        .orElse(true);
  }

  public void save(final String personId, final boolean wanted) {
    db.insertInto(T_PHONE_MESSAGES)
        .set(T_PHONE_MESSAGES.PERSON_ID, personId)
        .set(T_PHONE_MESSAGES.WANTED, wanted)
        .onConflict(T_PHONE_MESSAGES.PERSON_ID)
        .doUpdate()
        .set(T_PHONE_MESSAGES.WANTED, wanted)
        .execute();
  }
}
