package com.volan.garage.bm.car.control;

import static com.volan.garage.generated.db.tables.TCar.T_CAR;
import static com.volan.garage.generated.db.tables.VCarReader.V_CAR_READER;
import static org.jooq.impl.DSL.noCondition;

import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.car.entity.CarPageDO;
import com.volan.garage.bm.car.entity.CarRight;
import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.car.entity.ReadableCarDO;
import com.volan.garage.bm.car.entity.ReadableCarPageDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;
import org.jooq.SelectConditionStep;

/**
 * The queries on t_car. Each one asks for the owner, or, with "readable" in its name, for whoever
 * may read the car by v_car_reader: its owner and the people it is shared with at this moment.
 * There are two exceptions: {@link #findPageOfEverybody}, which no request may reach, and {@link
 * #findOfAnybodyForChange}, which only sharing a car needs.
 */
@ApplicationScoped
public class CarAccessBA {

  private final DSLContext db;

  public CarAccessBA(final DSLContext db) {
    this.db = db;
  }

  /**
   * The unique key decides, not a look before.
   *
   * @return false when this owner used the key before; then nothing was written
   */
  public boolean insert(final CarBE car, final String idempotencyKey) {
    return db.insertInto(T_CAR)
            .set(T_CAR.CAR_ID, car.id())
            .set(T_CAR.OWNER_ID, car.ownerId())
            .set(T_CAR.IDEMPOTENCY_KEY, idempotencyKey)
            .set(columns(car.details()))
            .set(T_CAR.CREATED_AT, car.createdAt().atOffset(ZoneOffset.UTC))
            .onConflict(T_CAR.OWNER_ID, T_CAR.IDEMPOTENCY_KEY)
            .doNothing()
            .execute()
        == 1;
  }

  public Optional<CarBE> findByKey(final String ownerId, final String idempotencyKey) {
    return db.selectFrom(T_CAR)
        .where(T_CAR.OWNER_ID.eq(ownerId))
        .and(T_CAR.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(CarAccessBA::toCar);
  }

  public Optional<CarBE> find(final UUID carId, final String ownerId) {
    return db.selectFrom(T_CAR).where(isOf(carId, ownerId)).fetchOptional(CarAccessBA::toCar);
  }

  public Optional<ReadableCarDO> findReadable(final UUID carId, final String personId) {
    return selectReadable(personId)
        .and(T_CAR.CAR_ID.eq(carId))
        .fetchOptional(CarAccessBA::toReadableCar);
  }

  /** Nobody else can change the car until the transaction ends. */
  public Optional<CarBE> findForChange(final UUID carId, final String ownerId) {
    return db.selectFrom(T_CAR)
        .where(isOf(carId, ownerId))
        .forUpdate()
        .fetchOptional(CarAccessBA::toCar);
  }

  /** The same whoever owns it, for a person who proved with a code or a sharing that they may. */
  public Optional<CarBE> findOfAnybodyForChange(final UUID carId) {
    return db.selectFrom(T_CAR)
        .where(T_CAR.CAR_ID.eq(carId))
        .forUpdate()
        .fetchOptional(CarAccessBA::toCar);
  }

  public void update(final CarBE car) {
    final Instant archivedAt = car.archivedAt();
    db.update(T_CAR)
        .set(columns(car.details()))
        .set(T_CAR.ARCHIVED_AT, archivedAt == null ? null : archivedAt.atOffset(ZoneOffset.UTC))
        .where(isOf(car.id(), car.ownerId()))
        .execute();
  }

  /** Newest first, the own cars and the shared ones together. */
  public ReadableCarPageDO findReadablePage(
      final String personId, final boolean archived, final Long after, final int size) {
    final var rows =
        selectReadable(personId)
            .and(archived ? T_CAR.ARCHIVED_AT.isNotNull() : T_CAR.ARCHIVED_AT.isNull())
            .and(isAfter(after))
            .orderBy(T_CAR.POSITION.desc())
            .limit(size + 1)
            .fetch();
    return new ReadableCarPageDO(
        rows.stream().limit(size).map(CarAccessBA::toReadableCar).toList(), nextAfter(rows, size));
  }

  /** The cars in use of all people, newest first. Only for what the service does by itself. */
  public CarPageDO findPageOfEverybody(final Long after, final int size) {
    final var rows =
        db.selectFrom(T_CAR)
            .where(T_CAR.ARCHIVED_AT.isNull())
            .and(isAfter(after))
            .orderBy(T_CAR.POSITION.desc())
            .limit(size + 1)
            .fetch();
    return new CarPageDO(
        rows.stream().limit(size).map(CarAccessBA::toCar).toList(), nextAfter(rows, size));
  }

  /** Each car once: nobody has one twice, nor one of their own by a sharing. */
  private SelectConditionStep<Record> selectReadable(final String personId) {
    return db.select(T_CAR.fields())
        .select(V_CAR_READER.CAR_RIGHT)
        .from(T_CAR)
        .join(V_CAR_READER)
        .on(V_CAR_READER.CAR_ID.eq(T_CAR.CAR_ID))
        .where(V_CAR_READER.PERSON_ID.eq(personId));
  }

  private static Condition isAfter(final Long after) {
    return after == null ? noCondition() : T_CAR.POSITION.lt(after);
  }

  /** One row more than asked for tells whether there is a next page. */
  private static Long nextAfter(final List<? extends Record> rows, final int size) {
    return rows.size() > size ? rows.get(size - 1).get(T_CAR.POSITION) : null;
  }

  /** Newest first. */
  public List<CarBE> findInUse(final String ownerId) {
    return db.selectFrom(T_CAR)
        .where(T_CAR.OWNER_ID.eq(ownerId))
        .and(T_CAR.ARCHIVED_AT.isNull())
        .orderBy(T_CAR.POSITION.desc())
        .fetch(CarAccessBA::toCar);
  }

  private static Condition isOf(final UUID carId, final String ownerId) {
    return T_CAR.CAR_ID.eq(carId).and(T_CAR.OWNER_ID.eq(ownerId));
  }

  /** Written by adding and by changing, so no field is forgotten in one of them. */
  private static Map<Field<?>, Object> columns(final CarDetailsDO details) {
    // Not Map.of: what was left out is null, and has to become empty.
    final Map<Field<?>, Object> columns = new HashMap<>();
    columns.put(T_CAR.NAME, details.name());
    columns.put(T_CAR.PLATE, details.plate());
    columns.put(T_CAR.MAKE_KEY, details.makeKey());
    columns.put(T_CAR.MAKE, details.make());
    columns.put(T_CAR.MODEL_KEY, details.modelKey());
    columns.put(T_CAR.MODEL, details.model());
    columns.put(T_CAR.MODEL_YEAR, details.year());
    columns.put(T_CAR.FUEL, details.fuel() == null ? null : details.fuel().name());
    return columns;
  }

  private static ReadableCarDO toReadableCar(final Record row) {
    return new ReadableCarDO(toCar(row), CarRight.valueOf(row.get(V_CAR_READER.CAR_RIGHT)));
  }

  private static CarBE toCar(final Record row) {
    final String fuel = row.get(T_CAR.FUEL);
    final OffsetDateTime archivedAt = row.get(T_CAR.ARCHIVED_AT);
    return new CarBE(
        row.get(T_CAR.CAR_ID),
        row.get(T_CAR.OWNER_ID),
        new CarDetailsDO(
            row.get(T_CAR.NAME),
            row.get(T_CAR.PLATE),
            row.get(T_CAR.MAKE_KEY),
            row.get(T_CAR.MAKE),
            row.get(T_CAR.MODEL_KEY),
            row.get(T_CAR.MODEL),
            row.get(T_CAR.MODEL_YEAR),
            fuel == null ? null : Fuel.valueOf(fuel)),
        row.get(T_CAR.CREATED_AT).toInstant(),
        archivedAt == null ? null : archivedAt.toInstant());
  }
}
