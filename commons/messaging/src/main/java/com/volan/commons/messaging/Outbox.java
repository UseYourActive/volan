package com.volan.commons.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.volan.commons.web.RequestId;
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

/**
 * The events of this service. They are written in the transaction of the change they tell about:
 * both are there, or none. {@link OutboxSender} gives each its number afterwards. The table comes
 * from the scripts of the service.
 */
@ApplicationScoped
public class Outbox {

  static final Table<Record> TABLE = DSL.table(DSL.name("t_outbox"));
  static final Field<Long> POSITION = DSL.field(DSL.name("position"), SQLDataType.BIGINT);
  static final Field<UUID> ID = DSL.field(DSL.name("event_id"), SQLDataType.UUID);
  static final Field<String> TYPE = DSL.field(DSL.name("type"), SQLDataType.VARCHAR);
  static final Field<String> KEY = DSL.field(DSL.name("event_key"), SQLDataType.VARCHAR);
  static final Field<OffsetDateTime> OCCURRED_AT =
      DSL.field(DSL.name("occurred_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);
  static final Field<String> REQUEST_ID = DSL.field(DSL.name("request_id"), SQLDataType.VARCHAR);
  static final Field<String> PAYLOAD = DSL.field(DSL.name("payload"), SQLDataType.CLOB);
  static final Field<OffsetDateTime> SENT_AT =
      DSL.field(DSL.name("sent_at"), SQLDataType.TIMESTAMPWITHTIMEZONE);

  /** Empty while the event waits. */
  static final Field<Long> FEED_NUMBER = DSL.field(DSL.name("feed_number"), SQLDataType.BIGINT);

  private final DSLContext db;
  private final ObjectMapper json;
  private final Clock clock;

  public Outbox(final DSLContext db, final ObjectMapper json, final Clock clock) {
    this.db = db;
    this.json = json;
    this.clock = clock;
  }

  /**
   * Refuses to work without a transaction, because then the event could get lost.
   *
   * <p>Lock or insert the row that the key names before: otherwise two changes of it at the same
   * moment can change places.
   */
  @Transactional(Transactional.TxType.MANDATORY)
  public void append(final String type, final String key, final Object payload) {
    db.insertInto(TABLE)
        .set(ID, UUID.randomUUID())
        .set(TYPE, type)
        .set(KEY, key)
        .set(OCCURRED_AT, now())
        .set(REQUEST_ID, RequestId.current())
        .set(PAYLOAD, write(payload))
        .execute();
  }

  OffsetDateTime now() {
    return clock.instant().atOffset(ZoneOffset.UTC);
  }

  private String write(final Object payload) {
    try {
      return json.writeValueAsString(payload);
    } catch (final JsonProcessingException e) {
      throw new IllegalArgumentException("An event that cannot be written as JSON", e);
    }
  }
}
