package com.volan.garage.bm.paper.control;

import static com.volan.garage.generated.db.tables.TPaper.T_PAPER;
import static org.jooq.impl.DSL.any;
import static org.jooq.impl.DSL.coalesce;
import static org.jooq.impl.DSL.max;
import static org.jooq.impl.DSL.min;
import static org.jooq.impl.DSL.month;
import static org.jooq.impl.DSL.sum;
import static org.jooq.impl.DSL.year;

import com.volan.garage.bm.paper.entity.CurrentPaperDO;
import com.volan.garage.bm.paper.entity.InspectionDO;
import com.volan.garage.bm.paper.entity.InspectionResult;
import com.volan.garage.bm.paper.entity.InsuranceDO;
import com.volan.garage.bm.paper.entity.PaperBE;
import com.volan.garage.bm.paper.entity.PaperCostDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperKind;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import com.volan.garage.bm.paper.entity.TaxDO;
import com.volan.garage.bm.paper.entity.VignetteDO;
import com.volan.garage.bm.paper.entity.VignetteSort;
import jakarta.enterprise.context.ApplicationScoped;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import org.jooq.Condition;
import org.jooq.DSLContext;
import org.jooq.Field;
import org.jooq.Record;

/** The queries on t_paper. Each one asks for the car or cars; whose that is, was checked before. */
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
   * @return empty when this car has no such paper
   */
  public Optional<PaperBE> find(final UUID paperId, final UUID carId) {
    return db.selectFrom(T_PAPER).where(isOf(paperId, carId)).fetchOptional(PaperAccessBA::toPaper);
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
   * Of each kind of each car the one that {@link PaperCurrentBA} calls current, found by the
   * database, because over all cars and years the history is long.
   */
  public List<CurrentPaperDO> findCurrent(final List<UUID> carIds) {
    return db.select(
            T_PAPER.CAR_ID, T_PAPER.PAPER_ID, T_PAPER.KIND, T_PAPER.VALID_UNTIL, T_PAPER.POSITION)
        .distinctOn(T_PAPER.CAR_ID, T_PAPER.KIND)
        .from(T_PAPER)
        .where(T_PAPER.CAR_ID.eq(any(carIds.toArray(UUID[]::new))))
        .orderBy(T_PAPER.CAR_ID, T_PAPER.KIND, T_PAPER.VALID_UNTIL.desc(), T_PAPER.POSITION.desc())
        .fetch(
            row ->
                new CurrentPaperDO(
                    row.get(T_PAPER.CAR_ID),
                    row.get(T_PAPER.PAPER_ID),
                    PaperKind.valueOf(row.get(T_PAPER.KIND)),
                    new PaperPlaceDO(row.get(T_PAPER.VALID_UNTIL), row.get(T_PAPER.POSITION))));
  }

  public void update(final UUID paperId, final UUID carId, final PaperDetailsDO details) {
    db.update(T_PAPER).set(columns(details)).where(isOf(paperId, carId)).execute();
  }

  /**
   * @return false when this car has no such paper
   */
  public boolean delete(final UUID paperId, final UUID carId) {
    return db.deleteFrom(T_PAPER).where(isOf(paperId, carId)).execute() == 1;
  }

  /**
   * One row for each kind and month that has papers with a price or kilometres, so the database
   * adds up and not we. The kilometres of an inspection that is still to come are left out: its
   * first day is the one of the registration, and nobody knows on which day they were read.
   *
   * @param from the first day that counts
   * @param to the last day that counts
   */
  public List<PaperCostDO> sumUp(final UUID carId, final LocalDate from, final LocalDate to) {
    final Field<Integer> year = year(T_PAPER.VALID_FROM);
    final Field<Integer> month = month(T_PAPER.VALID_FROM);
    final Field<BigDecimal> cents = coalesce(sum(T_PAPER.PRICE_CENTS), BigDecimal.ZERO);
    final Condition done = T_PAPER.INSPECTION_RESULT.ne(InspectionResult.NOT_YET_INSPECTED.name());
    final Field<Integer> lowestKm = min(T_PAPER.ODOMETER_KM).filterWhere(done);
    final Field<Integer> highestKm = max(T_PAPER.ODOMETER_KM).filterWhere(done);
    return db.select(T_PAPER.KIND, year, month, cents, lowestKm, highestKm)
        .from(T_PAPER)
        .where(T_PAPER.CAR_ID.eq(carId))
        .and(T_PAPER.VALID_FROM.between(from, to))
        .and(T_PAPER.PRICE_CENTS.isNotNull().or(T_PAPER.ODOMETER_KM.isNotNull()))
        .groupBy(T_PAPER.KIND, year, month)
        .fetch(
            row ->
                new PaperCostDO(
                    PaperKind.valueOf(row.get(T_PAPER.KIND)),
                    YearMonth.of(row.get(year), row.get(month)),
                    row.get(cents).longValueExact(),
                    row.get(lowestKm),
                    row.get(highestKm)));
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
    final InsuranceDO insurance = details.insurance();
    columns.put(T_PAPER.INSURER, from(insurance, InsuranceDO::insurer));
    columns.put(T_PAPER.POLICY_NUMBER, from(insurance, InsuranceDO::policyNumber));
    final InspectionDO inspection = details.inspection();
    columns.put(T_PAPER.INSPECTION_RESULT, from(inspection, said -> said.result().name()));
    columns.put(T_PAPER.ODOMETER_KM, from(inspection, InspectionDO::odometerKm));
    columns.put(T_PAPER.STATION, from(inspection, InspectionDO::station));
    final VignetteDO vignette = details.vignette();
    columns.put(T_PAPER.VIGNETTE_SORT, from(vignette, said -> said.sort().name()));
    columns.put(T_PAPER.STARTS_AT, from(vignette, VignetteDO::startsAt));
    columns.put(T_PAPER.TAX_YEAR, from(details.tax(), TaxDO::year));
    return columns;
  }

  /** Null when there is nothing to take it from. */
  private static <T, R> R from(final T said, final Function<T, R> part) {
    return said == null ? null : part.apply(said);
  }

  private static PaperBE toPaper(final Record row) {
    final PaperKind kind = PaperKind.valueOf(row.get(T_PAPER.KIND));
    return new PaperBE(
        row.get(T_PAPER.PAPER_ID),
        row.get(T_PAPER.POSITION),
        new PaperDetailsDO(
            kind,
            row.get(T_PAPER.VALID_FROM),
            row.get(T_PAPER.VALID_UNTIL),
            row.get(T_PAPER.PRICE_CENTS),
            row.get(T_PAPER.NOTE),
            // Without anything in it the details make it null.
            kind == PaperKind.INSURANCE
                ? new InsuranceDO(row.get(T_PAPER.INSURER), row.get(T_PAPER.POLICY_NUMBER))
                : null,
            from(
                row.get(T_PAPER.INSPECTION_RESULT),
                result ->
                    new InspectionDO(
                        InspectionResult.valueOf(result),
                        row.get(T_PAPER.ODOMETER_KM),
                        row.get(T_PAPER.STATION))),
            from(
                row.get(T_PAPER.VIGNETTE_SORT),
                sort -> new VignetteDO(VignetteSort.valueOf(sort), row.get(T_PAPER.STARTS_AT))),
            from(row.get(T_PAPER.TAX_YEAR), TaxDO::new)));
  }
}
