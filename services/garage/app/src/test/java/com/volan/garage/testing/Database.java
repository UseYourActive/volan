package com.volan.garage.testing;

import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jooq.DSLContext;

/** Lets tests start fresh and look at what was written. */
@ApplicationScoped
public class Database {

  private final DSLContext db;

  public Database(final DSLContext db) {
    this.db = db;
  }

  public void clean() {
    db.execute(
        "TRUNCATE t_order, t_order_item, t_outbox, t_inbox, t_car, t_fill, t_paper, t_expense,"
            + " t_phone");
  }

  public int count(final String table) {
    return db.fetchCount(org.jooq.impl.DSL.table(org.jooq.impl.DSL.name(table)));
  }

  /** A car as the service wrote it before it knew make, model, year and fuel. */
  public void insertCarFromBefore(final UUID carId, final String ownerId, final String name) {
    db.execute(
        "INSERT INTO t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " VALUES (?, ?, 'click-from-before', ?, now())",
        carId,
        ownerId,
        name);
  }

  /** Every column of every car, to see that nothing changed. */
  public List<Map<String, Object>> cars() {
    return db.fetch("SELECT * FROM t_car ORDER BY position").intoMaps();
  }

  /** Every column of every fill, to see that nothing changed. */
  public List<Map<String, Object>> fills() {
    return db.fetch("SELECT * FROM t_fill ORDER BY position").intoMaps();
  }

  /** Every column of every paper, to see that nothing changed. */
  public List<Map<String, Object>> papers() {
    return db.fetch("SELECT * FROM t_paper ORDER BY position").intoMaps();
  }

  /** The database refuses every paper meanwhile, and its message shows the whole row. */
  public void whileNoPaperCanBeSaved(final Runnable work) {
    db.execute(
        "ALTER TABLE t_paper ADD CONSTRAINT no_paper_can_be_saved CHECK (kind IS NULL) NOT VALID");
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_paper DROP CONSTRAINT no_paper_can_be_saved");
    }
  }

  /** Every column of every expense, to see that nothing changed. */
  public List<Map<String, Object>> expenses() {
    return db.fetch("SELECT * FROM t_expense ORDER BY position").intoMaps();
  }

  /** The database refuses every expense meanwhile, and its message shows the whole row. */
  public void whileNoExpenseCanBeSaved(final Runnable work) {
    db.execute(
        "ALTER TABLE t_expense ADD CONSTRAINT no_expense_can_be_saved CHECK (kind IS NULL) NOT"
            + " VALID");
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_expense DROP CONSTRAINT no_expense_can_be_saved");
    }
  }

  /** A row of t_phone. */
  public record Phone(UUID id, String ownerId, String address, Instant seenAt) {}

  public List<Phone> phones() {
    return db.fetch("SELECT phone_id, owner_id, address, seen_at FROM t_phone ORDER BY phone_id")
        .map(
            row ->
                new Phone(
                    row.get(0, UUID.class),
                    row.get(1, String.class),
                    row.get(2, String.class),
                    row.get(3, OffsetDateTime.class).toInstant()));
  }

  /** The database refuses every phone meanwhile, and its message shows the whole row. */
  public void whileNoPhoneCanBeSaved(final Runnable work) {
    db.execute(
        "ALTER TABLE t_phone ADD CONSTRAINT no_phone_can_be_saved CHECK (seen_at IS NULL) NOT"
            + " VALID");
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_phone DROP CONSTRAINT no_phone_can_be_saved");
    }
  }

  /** The events about one thing, in the order they will be sent. */
  public List<String> events(final String key) {
    return db.fetch("SELECT type FROM t_outbox WHERE event_key = ? ORDER BY position", key)
        .getValues(0, String.class);
  }

  /** What the events about one thing tell, in the order they will be sent. */
  public List<String> payloads(final String key) {
    return db.fetch("SELECT payload FROM t_outbox WHERE event_key = ? ORDER BY position", key)
        .getValues(0, String.class);
  }
}
