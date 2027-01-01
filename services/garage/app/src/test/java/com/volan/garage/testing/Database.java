package com.volan.garage.testing;

import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import org.jooq.DSLContext;
import org.jooq.ExecuteContext;
import org.jooq.ExecuteListener;
import org.jooq.ExecuteListenerProvider;
import org.jooq.impl.DSL;
import org.jooq.impl.DefaultExecuteListenerProvider;

/** Lets tests start fresh and look at what was written. */
@ApplicationScoped
public class Database {

  private final DSLContext db;

  public Database(final DSLContext db) {
    this.db = db;
  }

  public void clean() {
    db.execute(
        "TRUNCATE t_outbox, t_inbox, t_car, t_import, t_fill, t_paper, t_paper_payment, t_expense,"
            + " t_attachment, t_car_photo, t_phone, t_reminder, t_wake, t_car_share");
  }

  public int count(final String table) {
    return db.fetchCount(DSL.table(DSL.name(table)));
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

  /** A car as the service wrote it while make and model were free texts. */
  public void insertCarWithTypedMake(
      final UUID carId, final String ownerId, final String make, final String model) {
    db.execute(
        "INSERT INTO t_car"
            + " (car_id, owner_id, idempotency_key, name, plate, make, model, created_at)"
            + " VALUES (?, ?, 'click-' || ?, 'Old van', 'TEST 002', ?, ?, now())",
        carId,
        ownerId,
        carId.toString(),
        make,
        model);
  }

  /** A change as the version before the keys writes it: it knows only the two texts. */
  public void typeOver(final UUID carId, final String make, final String model) {
    db.execute("UPDATE t_car SET make = ?, model = ? WHERE car_id = ?", make, model, carId);
  }

  /** Corrects the name of a make until the work is done. */
  public void whileTheMakeIsCalled(final String key, final String name, final Runnable work) {
    final String before =
        db.fetchOne("SELECT name FROM t_make WHERE make_key = ?", key).get(0, String.class);
    db.execute("UPDATE t_make SET name = ? WHERE make_key = ?", name, key);
    try {
      work.run();
    } finally {
      db.execute("UPDATE t_make SET name = ? WHERE make_key = ?", before, key);
    }
  }

  /** Corrects the name of a model, and nothing else, until the work is done. */
  public void whileTheModelIsCalled(
      final String makeKey, final String key, final String name, final Runnable work) {
    final String before =
        db.fetchOne("SELECT name FROM t_model WHERE make_key = ? AND model_key = ?", makeKey, key)
            .get(0, String.class);
    final String rename = "UPDATE t_model SET name = ? WHERE make_key = ? AND model_key = ?";
    db.execute(rename, name, makeKey, key);
    try {
      work.run();
    } finally {
      db.execute(rename, before, makeKey, key);
    }
  }

  /** As the playbook car-list says it for a script that corrects the name of a model. */
  public void writeTheNewNameIntoCars(
      final String makeKey, final String key, final String oldName, final String newName) {
    db.execute(
        "UPDATE t_car SET model = ? WHERE make_key = ? AND model_key = ? AND model = ?",
        newName,
        makeKey,
        key,
        oldName);
  }

  /** Adds a model to the list until the work is done. */
  public void whileThereIsAModel(
      final String makeKey, final String key, final String name, final Runnable work) {
    db.execute("INSERT INTO t_model VALUES (?, ?, ?, '{}', NULL)", makeKey, key, name);
    try {
      work.run();
    } finally {
      db.execute("DELETE FROM t_model WHERE make_key = ? AND model_key = ?", makeKey, key);
    }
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

  /** Every part of every paper, to see that nothing changed. */
  public List<Map<String, Object>> payments() {
    return db.fetch("SELECT * FROM t_paper_payment ORDER BY paper_id, due_on").intoMaps();
  }

  /** A paper as the service wrote it before each kind had details of its own. */
  public void insertPaperFromBefore(final UUID paperId, final UUID carId, final String kind) {
    db.execute(
        "INSERT INTO t_paper (paper_id, car_id, idempotency_key, kind, valid_from, valid_until)"
            + " VALUES (?, ?, 'before-' || ?, ?, DATE '2026-04-01', DATE '2027-03-31')",
        paperId,
        carId,
        kind,
        kind);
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

  /**
   * So many fills for 1 cent and so many expenses for 2, spread over the days of 2026. Written
   * directly, because one request for each would take long.
   */
  public void insertFillsAndExpenses(final UUID carId, final int howMany) {
    db.execute(
        "INSERT INTO t_fill (fill_id, car_id, idempotency_key, filled_on, odometer_km, fuel,"
            + " amount_milli, total_cents, is_full, missed_before)"
            + " SELECT gen_random_uuid(), ?, 'many-' || i, DATE '2026-01-01' + i % 365,"
            + " 1000 + i % 365, 'LPG', 40000, 1, true, false FROM generate_series(1, ?) i",
        carId, howMany);
    db.execute(
        "INSERT INTO t_expense (expense_id, car_id, idempotency_key, kind, spent_on, total_cents,"
            + " title) SELECT gen_random_uuid(), ?, 'many-' || i,"
            + " CASE i % 2 WHEN 0 THEN 'REPAIR' ELSE 'WASH' END, DATE '2026-01-01' + i % 365, 2,"
            + " 'Made-up work' FROM generate_series(1, ?) i",
        carId, howMany);
  }

  /** Every column of every attachment, the content as its hash, to see that nothing changed. */
  public List<Map<String, Object>> attachments() {
    return db.fetch(
            "SELECT attachment_id, position, car_id, paper_id, fill_id, expense_id,"
                + " idempotency_key, kind, name, size_bytes, content_sha256, added_at,"
                + " md5(content) AS content FROM t_attachment ORDER BY position")
        .intoMaps();
  }

  /** So many attachments with the same small content; written directly, 5 for each expense. */
  public void insertAttachments(final UUID carId, final int howMany) {
    insertFillsAndExpenses(carId, howMany / 5);
    db.execute(
        "INSERT INTO t_attachment (attachment_id, car_id, expense_id, idempotency_key, kind,"
            + " size_bytes, content_sha256, added_at, content)"
            + " SELECT gen_random_uuid(), car_id, expense_id, 'many-' || expense_id || i, 'PDF', 5,"
            + " 'made-up', now(), '%PDF-' FROM t_expense, generate_series(1, 5) i"
            + " WHERE car_id = ?",
        carId);
  }

  /** The database refuses every attachment meanwhile, and its message shows the whole row. */
  public void whileNoAttachmentCanBeSaved(final Runnable work) {
    db.execute(
        "ALTER TABLE t_attachment ADD CONSTRAINT no_attachment_can_be_saved CHECK (kind IS NULL)"
            + " NOT VALID");
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_attachment DROP CONSTRAINT no_attachment_can_be_saved");
    }
  }

  /** An attachment of a paper and an expense at once, which the service never writes. */
  public void insertAttachmentOfTwo(final UUID carId, final UUID paperId, final UUID expenseId) {
    db.execute(
        "INSERT INTO t_attachment (attachment_id, car_id, paper_id, expense_id, idempotency_key,"
            + " kind, size_bytes, content_sha256, added_at, content)"
            + " VALUES (gen_random_uuid(), ?, ?, ?, 'click-0001', 'PDF', 5, 'made-up', now(),"
            + " '%PDF-')",
        carId, paperId, expenseId);
  }

  /** Every column of every picture, the content as its hash, to see that nothing changed. */
  public List<Map<String, Object>> photos() {
    return db.fetch(
            "SELECT car_id, photo_id, kind, md5(content) AS content FROM t_car_photo"
                + " ORDER BY car_id")
        .intoMaps();
  }

  /** The bytes of the picture as they are in the table. */
  public byte[] photoOf(final UUID carId) {
    return db.fetchOne("SELECT content FROM t_car_photo WHERE car_id = ?", carId)
        .get(0, byte[].class);
  }

  /** So many cars of one person, each with a small picture; written directly. */
  public void insertCarsWithAPhoto(final String ownerId, final int howMany) {
    db.execute(
        "INSERT INTO t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " SELECT gen_random_uuid(), ?, 'many-' || i, 'Made-up car', now()"
            + " FROM generate_series(1, ?) i",
        ownerId,
        howMany);
    db.execute(
        "INSERT INTO t_car_photo (car_id, photo_id, kind, content)"
            + " SELECT car_id, gen_random_uuid(), 'PNG', 'made-up' FROM t_car WHERE owner_id = ?",
        ownerId);
  }

  /** So many cars of this person and as many of somebody else that are shared with them, mixed. */
  public void insertOwnAndSharedCars(final String personId, final int howManyOfEach) {
    db.execute(
        "INSERT INTO t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " SELECT gen_random_uuid(), CASE i % 2 WHEN 0 THEN ? ELSE 'somebody-else' END,"
            + " 'many-' || i, 'Made-up car', now() FROM generate_series(1, 2 * ?) i",
        personId, howManyOfEach);
    db.execute(
        "INSERT INTO t_car_share (share_id, car_id, idempotency_key, name, share_right, code_hash,"
            + " expires_at, person_id, taken_at) SELECT gen_random_uuid(), car_id, 'many', 'Ben',"
            + " 'READ', car_id::text, now(), ?, now() FROM t_car WHERE owner_id = 'somebody-else'",
        personId);
  }

  /**
   * Every row about cars and what belongs to them, and every event, to see that nothing changed.
   */
  public Map<String, List<Map<String, Object>>> everything() {
    return Map.of(
        "cars", cars(),
        "fills", fills(),
        "imports", db.fetch("SELECT * FROM t_import ORDER BY import_id").intoMaps(),
        "papers", papers(),
        "payments", payments(),
        "expenses", expenses(),
        "attachments", attachments(),
        "photos", photos(),
        "shares", shares(),
        "events", db.fetch("SELECT * FROM t_outbox ORDER BY position").intoMaps());
  }

  /** What the service never does itself. */
  public void deleteCar(final UUID carId) {
    db.execute("DELETE FROM t_car WHERE car_id = ?", carId);
  }

  /** The database refuses every picture meanwhile, and its message shows the whole row. */
  public void whileNoPhotoCanBeSaved(final Runnable work) {
    db.execute(
        "ALTER TABLE t_car_photo ADD CONSTRAINT no_photo_can_be_saved CHECK (kind IS NULL)"
            + " NOT VALID");
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_car_photo DROP CONSTRAINT no_photo_can_be_saved");
    }
  }

  /**
   * What the service asked the database for.
   *
   * @param statements the text of each query, without its values
   */
  public record Work(int queries, int rows, List<String> statements) {}

  /** Counts every query of the service meanwhile, and every row that came back. */
  public Work watch(final Runnable work) {
    final List<String> statements = new CopyOnWriteArrayList<>();
    final AtomicInteger rows = new AtomicInteger();
    final ExecuteListenerProvider[] before = db.configuration().executeListenerProviders();
    final ExecuteListenerProvider[] all = Arrays.copyOf(before, before.length + 1);
    all[before.length] =
        new DefaultExecuteListenerProvider(
            new ExecuteListener() {
              @Override
              public void executeStart(final ExecuteContext context) {
                statements.add(context.sql());
              }

              @Override
              public void recordEnd(final ExecuteContext context) {
                rows.incrementAndGet();
              }
            });
    db.configuration().set(all);
    try {
      work.run();
    } finally {
      db.configuration().set(before);
    }
    return new Work(statements.size(), rows.get(), List.copyOf(statements));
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

  /** Every column of every sharing, to see what is kept and that nothing changed. */
  public List<Map<String, Object>> shares() {
    return db.fetch("SELECT * FROM t_car_share ORDER BY expires_at, share_id").intoMaps();
  }

  /** The database refuses every sharing meanwhile, and its message shows the whole row. */
  public void whileNoShareCanBeSaved(final Runnable work) {
    db.execute(
        "ALTER TABLE t_car_share ADD CONSTRAINT no_share_can_be_saved CHECK (name IS NULL) NOT"
            + " VALID");
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_car_share DROP CONSTRAINT no_share_can_be_saved");
    }
  }

  /** So many cars of different people, each with an inspection that ends on this day. */
  public void insertCarsWithAPaper(final int howMany, final LocalDate end) {
    db.execute(
        "INSERT INTO t_car (car_id, owner_id, idempotency_key, name, created_at)"
            + " SELECT gen_random_uuid(), 'owner-' || i, 'many-' || i, 'Made-up car', now()"
            + " FROM generate_series(1, ?) i",
        howMany);
    db.execute(
        "INSERT INTO t_paper (paper_id, car_id, idempotency_key, kind, valid_from, valid_until)"
            + " SELECT gen_random_uuid(), car_id, 'many', 'INSPECTION', ?::date - 365, ?::date"
            + " FROM t_car WHERE owner_id LIKE 'owner-%'",
        end, end);
  }

  /** Every column of every reminder, the first made first, to see what changed. */
  public List<Map<String, Object>> reminders() {
    return db.fetch("SELECT * FROM t_reminder ORDER BY created_at, due_on, step DESC").intoMaps();
  }

  /** The steps of all reminders of a paper, in the order they were made. */
  public List<Integer> steps(final String paperId) {
    return db.fetch(
            "SELECT step FROM t_reminder WHERE paper_id = ?::uuid ORDER BY created_at, due_on",
            paperId)
        .getValues(0, Integer.class);
  }

  /** The same reminder once more with another id, past everything that looks before. */
  public void repeatReminders() {
    db.execute(
        "INSERT INTO t_reminder (reminder_id, car_id, paper_id, reason, due_on, step, created_at)"
            + " SELECT gen_random_uuid(), car_id, paper_id, reason, due_on, step, created_at"
            + " FROM t_reminder");
  }

  /** The database refuses the reminders of this paper meanwhile, and those of no other. */
  public void whileNoReminderCanBeMadeFor(final String paperId, final Runnable work) {
    db.execute(
        "ALTER TABLE t_reminder ADD CONSTRAINT no_reminder_can_be_made CHECK (paper_id <> {0})"
            + " NOT VALID",
        DSL.inline(UUID.fromString(paperId)));
    try {
      work.run();
    } finally {
      db.execute("ALTER TABLE t_reminder DROP CONSTRAINT no_reminder_can_be_made");
    }
  }

  /** The events about one thing, in the order they will be sent. */
  public List<String> events(final String key) {
    return db.fetch("SELECT type FROM t_outbox WHERE event_key = ? ORDER BY position", key)
        .getValues(0, String.class);
  }

  /** The events about one thing that have a number, in the order other services will read them. */
  public List<String> numberedEvents(final String key) {
    return db.fetch(
            "SELECT type FROM t_outbox WHERE event_key = ? AND feed_number IS NOT NULL"
                + " ORDER BY feed_number",
            key)
        .getValues(0, String.class);
  }

  /** Whether somebody waits for a row or a table that another transaction holds. */
  public boolean somebodyWaitsForALock() {
    return db.fetchOne(
            "SELECT count(*) > 0 FROM pg_stat_activity"
                + " WHERE datname = current_database() AND wait_event_type = 'Lock'")
        .get(0, Boolean.class);
  }

  /** What the events about one thing tell, in the order they will be sent. */
  public List<String> payloads(final String key) {
    return db.fetch("SELECT payload FROM t_outbox WHERE event_key = ? ORDER BY position", key)
        .getValues(0, String.class);
  }
}
