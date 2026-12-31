package com.volan.garage.bm.paper.control;

import static com.volan.garage.generated.db.tables.TPaper.T_PAPER;
import static org.jooq.impl.DSL.month;
import static org.jooq.impl.DSL.sum;
import static org.jooq.impl.DSL.year;

import com.volan.garage.bm.paper.entity.PaperBE;
import com.volan.garage.bm.paper.entity.PaperCostDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import jakarta.enterprise.context.ApplicationScoped;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;

/** The queries on t_paper. Each one asks for the car; whose that is, was checked before. */
@ApplicationScoped
public class PaperAccessBA {

  private final DSLContext db;

  public PaperAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** The unique key of the table refuses a second paper with this key. */
  public void insert(
      final UUID paperId,
      final UUID carId,
      final String idempotencyKey,
      final PaperDetailsDO details) {
    db.insertInto(T_PAPER)
        .set(T_PAPER.PAPER_ID, paperId)
        .set(T_PAPER.CAR_ID, carId)
        .set(T_PAPER.IDEMPOTENCY_KEY, idempotencyKey)
        .set(columns(details))
        .execute();
  }

  public Optional<PaperBE> findByKey(final UUID carId, final String idempotencyKey) {
    return db.selectFrom(T_PAPER)
        .where(T_PAPER.CAR_ID.eq(carId))
        .and(T_PAPER.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(PaperAccessBA::toPaper);
  }

  /**
   * The one that ends last first. All of them in one query, because which one is current depends on
   * the others; a car gets a few in a year.
   */
  public List<PaperBE> findAll(final UUID carId) {
    return db.selectFrom(T_PAPER)
        .where(T_PAPER.CAR_ID.eq(carId))
        .orderBy(T_PAPER.VALID_UNTIL.desc(), T_PAPER.POSITION.desc())
        .fetch(PaperAccessBA::toPaper);
  }

  /**
   * @return false when this car has no such paper
   */
  public boolean update(final UUID paperId, final UUID carId, final PaperDetailsDO details) {
    return db.update(T_PAPER).set(columns(details)).where(isOf(paperId, carId)).execute() == 1;
  }

  /**
   * @return false when this car has no such paper
   */
  public boolean delete(final UUID paperId, final UUID carId) {
    return db.deleteFrom(T_PAPER).where(isOf(paperId, carId)).execute() == 1;
  }

  /**
   * One row for each kind and month that has papers with a price, so the database adds up and not
   * we.
   *
   * @param from the first day that counts
   * @param to the last day that counts
   */
  public List<PaperCostDO> sumUp(final UUID carId, final LocalDate from, final LocalDate to) {
    final Field<Integer> year = year(T_PAPER.VALID_FROM);
    final Field<Integer> month = month(T_PAPER.VALID_FROM);
    final Field<BigDecimal> cents = sum(T_PAPER.PRICE_CENTS);
    return db.select(T_PAPER.KIND, year, month, cents)
        .from(T_PAPER)
        .where(T_PAPER.CAR_ID.eq(carId))
        .and(T_PAPER.VALID_FROM.between(from, to))
        .and(T_PAPER.PRICE_CENTS.isNotNull())
        .groupBy(T_PAPER.KIND, year, month)
        .fetch(
            row ->
                new PaperCostDO(
                    PaperKind.valueOf(row.get(T_PAPER.KIND)),
                    YearMonth.of(row.get(year), row.get(month)),
                    row.get(cents).longValueExact()));
  }

  private static Condition isOf(final UUID paperId, final UUID carId) {
    return T_PAPER.PAPER_ID.eq(paperId).and(T_PAPER.CAR_ID.eq(carId));
  }

  /** Written by adding and by changing, so no field is forgotten in one of them. */
  private static Map<Field<?>, Object> columns(final PaperDetailsDO details) {
    // Not Map.of: what was left out is null, and has to become empty.
    final Map<Field<?>, Object> columns = new HashMap<>();
    columns.put(T_PAPER.KIND, details.kind().name());
    columns.put(T_PAPER.VALID_FROM, details.validFrom());
    columns.put(T_PAPER.VALID_UNTIL, details.validUntil());
    columns.put(T_PAPER.PRICE_CENTS, details.priceCents());
    columns.put(T_PAPER.NOTE, details.note());
    return columns;
  }

  private static PaperBE toPaper(final Record row) {
    return new PaperBE(
        row.get(T_PAPER.PAPER_ID),
        row.get(T_PAPER.POSITION),
        new PaperDetailsDO(
            PaperKind.valueOf(row.get(T_PAPER.KIND)),
            row.get(T_PAPER.VALID_FROM),
            row.get(T_PAPER.VALID_UNTIL),
            row.get(T_PAPER.PRICE_CENTS),
            row.get(T_PAPER.NOTE)));
  }
}
