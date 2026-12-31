package com.volan.garage.testing;

import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import org.jooq.DSLContext;

/** Lets tests start fresh and look at what was written. */
@ApplicationScoped
public class Database {

  private final DSLContext db;

  public Database(final DSLContext db) {
    this.db = db;
  }

  public void clean() {
    db.execute("TRUNCATE t_order, t_order_item, t_outbox, t_inbox, t_car");
  }

  public int count(final String table) {
    return db.fetchCount(org.jooq.impl.DSL.table(org.jooq.impl.DSL.name(table)));
  }

  /** The events about one order, in the order they will be sent. */
  public List<String> events(final String orderId) {
    return db.fetch("SELECT type FROM t_outbox WHERE event_key = ? ORDER BY position", orderId)
        .getValues(0, String.class);
  }

  /** What the events about one thing tell, in the order they will be sent. */
  public List<String> payloads(final String key) {
    return db.fetch("SELECT payload FROM t_outbox WHERE event_key = ? ORDER BY position", key)
        .getValues(0, String.class);
  }
}
