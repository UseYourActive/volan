package com.volan.commons.messaging;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;
import org.jooq.Table;
import org.jooq.impl.DSL;
import org.jooq.impl.SQLDataType;

/** Remembers which events were handled, in the transaction of the work they caused. */
@ApplicationScoped
public class Inbox {

  private static final Table<Record> TABLE = DSL.table(DSL.name("t_inbox"));
  private static final Field<UUID> ID = DSL.field(DSL.name("event_id"), SQLDataType.UUID);
  private static final Field<OffsetDateTime> HANDLED_AT =
      DSL.field(DSL.name("handled_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);

  private final DSLContext db;
  private final Clock clock;

  public Inbox(final DSLContext db, final Clock clock) {
    this.db = db;
    this.clock = clock;
  }

  /**
   * One statement decides. Asking first and writing later would let two copies do the work twice.
   *
   * @return false when the event was handled before
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public boolean isNew(final UUID eventId) {
    return db.insertInto(TABLE)
            .set(ID, eventId)
            .set(HANDLED_AT, clock.instant().atOffset(ZoneOffset.UTC))
            .onConflictDoNothing()
            .execute()
        == 1;
  }
}
