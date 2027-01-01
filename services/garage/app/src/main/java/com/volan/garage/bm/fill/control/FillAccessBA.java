package com.volan.garage.bm.fill.control;

import static com.volan.garage.generated.db.tables.TFill.T_FILL;
import static org.jooq.impl.DSL.max;
import static org.jooq.impl.DSL.min;
import static org.jooq.impl.DSL.month;
import static org.jooq.impl.DSL.noCondition;
import static org.jooq.impl.DSL.row;
import static org.jooq.impl.DSL.sum;
import static org.jooq.impl.DSL.year;

import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.fill.entity.FillBE;
import com.volan.garage.bm.fill.entity.FillCostDO;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillPlaceDO;
import com.volan.garage.generated.db.tables.records.TFillRecord;
import jakarta.enterprise.context.ApplicationScoped;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.InsertSetMoreStep;
import org.jooq.Record;

/** The queries on t_fill. Each one asks for the car; whose that is, was checked before. */
@ApplicationScoped
public class FillAccessBA {

  private final DSLContext db;

  public FillAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** The unique key of the table refuses a second fill with this key. */
  public void insert(
      final UUID fillId,
      final UUID carId,
      final String idempotencyKey,
      final FillDetailsDO details) {
    db.insertInto(T_FILL)
        .set(T_FILL.FILL_ID, fillId)
        .set(T_FILL.CAR_ID, carId)
        .set(T_FILL.IDEMPOTENCY_KEY, idempotencyKey)
        .set(columns(details))
        .execute();
  }

  /**
   * The new fills of an import in one statement, however many they are.
   *
   * @param fills at least one, by the idempotency key each of them gets
   */
  public void insertAll(
      final UUID importId, final UUID carId, final Map<String, FillDetailsDO> fills) {
    InsertSetMoreStep<TFillRecord> rows = null;
    for (final var fill : fills.entrySet()) {
      rows =
          (rows == null ? db.insertInto(T_FILL) : rows.newRecord())
              .set(T_FILL.FILL_ID, UUID.randomUUID())
              .set(T_FILL.CAR_ID, carId)
              .set(T_FILL.IDEMPOTENCY_KEY, fill.getKey())
              .set(T_FILL.IMPORT_ID, importId)
              .set(columns(fill.getValue()));
    }
    Objects.requireNonNull(rows, "An import without fills").execute();
  }

  /** All fills of the car, by their idempotency key. */
  public Map<String, FillDetailsDO> findAllByKey(final UUID carId) {
    return db.selectFrom(T_FILL)
        .where(T_FILL.CAR_ID.eq(carId))
        .fetchMap(row -> row.get(T_FILL.IDEMPOTENCY_KEY), row -> toFill(row).details());
  }

  /** How many fills of an import are still there. */
  public int countOfImport(final UUID importId) {
    return db.fetchCount(T_FILL, T_FILL.IMPORT_ID.eq(importId));
  }

  public Optional<FillBE> findByKey(final UUID carId, final String idempotencyKey) {
    return db.selectFrom(T_FILL)
        .where(T_FILL.CAR_ID.eq(carId))
        .and(T_FILL.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(FillAccessBA::toFill);
  }

  public Optional<FillBE> find(final UUID fillId, final UUID carId) {
    return db.selectFrom(T_FILL).where(isOf(fillId, carId)).fetchOptional(FillAccessBA::toFill);
  }

  /**
   * Oldest first. All of them in one query, because the consumption of a fill depends on those
   * before it, however far back the last full one is.
   *
   * @param before only those that stand before this place; null for all
   */
  public List<FillBE> findAll(final UUID carId, final FillPlaceDO before) {
    return db.selectFrom(T_FILL)
        .where(T_FILL.CAR_ID.eq(carId))
        .and(
            before == null
                ? noCondition()
                : row(T_FILL.FILLED_ON, T_FILL.ODOMETER_KM, T_FILL.POSITION)
                    .lt(before.filledOn(), before.odometerKm(), before.position()))
        .orderBy(T_FILL.FILLED_ON, T_FILL.ODOMETER_KM, T_FILL.POSITION)
        .fetch(FillAccessBA::toFill);
  }

  /**
   * Whether an earlier day has more kilometres or a later one fewer, over all fuels.
   *
   * @param except the fill that is changed, null for a new one
   */
  public boolean contradicts(final UUID carId, final FillDetailsDO details, final UUID except) {
    final Condition earlierWithMore =
        T_FILL.FILLED_ON.lt(details.filledOn()).and(T_FILL.ODOMETER_KM.gt(details.odometerKm()));
    final Condition laterWithFewer =
        T_FILL.FILLED_ON.gt(details.filledOn()).and(T_FILL.ODOMETER_KM.lt(details.odometerKm()));
    return db.fetchExists(
        T_FILL,
        T_FILL
            .CAR_ID
            .eq(carId)
            .and(except == null ? noCondition() : T_FILL.FILL_ID.ne(except))
            .and(earlierWithMore.or(laterWithFewer)));
  }

  public void update(final UUID fillId, final UUID carId, final FillDetailsDO details) {
    db.update(T_FILL).set(columns(details)).where(isOf(fillId, carId)).execute();
  }

  /**
   * @return false when this car has no such fill
   */
  public boolean delete(final UUID fillId, final UUID carId) {
    return db.deleteFrom(T_FILL).where(isOf(fillId, carId)).execute() == 1;
  }

  /**
   * One row for each month that has fills, so the database adds up and not we.
   *
   * @param from the first day that counts
   * @param to the last day that counts
   */
  public List<FillCostDO> sumUp(final UUID carId, final LocalDate from, final LocalDate to) {
    final Field<Integer> year = year(T_FILL.FILLED_ON);
    final Field<Integer> month = month(T_FILL.FILLED_ON);
    final Field<BigDecimal> cents = sum(T_FILL.TOTAL_CENTS);
    final Field<Integer> lowestKm = min(T_FILL.ODOMETER_KM);
    final Field<Integer> highestKm = max(T_FILL.ODOMETER_KM);
    return db.select(year, month, cents, lowestKm, highestKm)
        .from(T_FILL)
        .where(T_FILL.CAR_ID.eq(carId))
        .and(T_FILL.FILLED_ON.between(from, to))
        .groupBy(year, month)
        .fetch(
            row ->
                new FillCostDO(
                    YearMonth.of(row.get(year), row.get(month)),
                    row.get(cents).longValueExact(),
                    row.get(lowestKm),
                    row.get(highestKm)));
  }

  private static Condition isOf(final UUID fillId, final UUID carId) {
    return T_FILL.FILL_ID.eq(fillId).and(T_FILL.CAR_ID.eq(carId));
  }

  /** Written by adding and by changing, so no field is forgotten in one of them. */
  private static Map<Field<?>, Object> columns(final FillDetailsDO details) {
    return Map.of(
        T_FILL.FILLED_ON, details.filledOn(),
        T_FILL.ODOMETER_KM, details.odometerKm(),
        T_FILL.FUEL, details.fuel().name(),
        T_FILL.AMOUNT_MILLI, details.amountMilli(),
        T_FILL.TOTAL_CENTS, details.totalCents(),
        T_FILL.IS_FULL, details.full(),
        T_FILL.MISSED_BEFORE, details.missedBefore());
  }

  private static FillBE toFill(final Record row) {
    return new FillBE(
        row.get(T_FILL.FILL_ID),
        row.get(T_FILL.POSITION),
        new FillDetailsDO(
            row.get(T_FILL.FILLED_ON),
            row.get(T_FILL.ODOMETER_KM),
            Fuel.valueOf(row.get(T_FILL.FUEL)),
            row.get(T_FILL.AMOUNT_MILLI),
            row.get(T_FILL.TOTAL_CENTS),
            row.get(T_FILL.IS_FULL),
            row.get(T_FILL.MISSED_BEFORE)));
  }
}
