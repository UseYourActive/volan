package com.volan.garage.bm.expense.control;

import static com.volan.garage.generated.db.tables.TExpense.T_EXPENSE;
import static org.jooq.impl.DSL.max;
import static org.jooq.impl.DSL.min;
import static org.jooq.impl.DSL.month;
import static org.jooq.impl.DSL.noCondition;
import static org.jooq.impl.DSL.row;
import static org.jooq.impl.DSL.sum;
import static org.jooq.impl.DSL.year;

import com.volan.garage.bm.expense.entity.ExpenseBE;
import com.volan.garage.bm.expense.entity.ExpenseCostDO;
import com.volan.garage.bm.expense.entity.ExpenseDetailsDO;
import com.volan.garage.bm.expense.entity.ExpenseKind;
import com.volan.garage.bm.expense.entity.ExpensePageDO;
import com.volan.garage.bm.expense.entity.ExpensePlaceDO;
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

/** The queries on t_expense. Each one asks for the car; whose that is, was checked before. */
@ApplicationScoped
public class ExpenseAccessBA {

  private final DSLContext db;

  public ExpenseAccessBA(final DSLContext db) {
    this.db = db;
  }

  /** The unique key of the table refuses a second expense with this key. */
  public ExpenseBE insert(
      final UUID expenseId,
      final UUID carId,
      final String idempotencyKey,
      final ExpenseDetailsDO details) {
    return db.insertInto(T_EXPENSE)
        .set(T_EXPENSE.EXPENSE_ID, expenseId)
        .set(T_EXPENSE.CAR_ID, carId)
        .set(T_EXPENSE.IDEMPOTENCY_KEY, idempotencyKey)
        .set(columns(details))
        .returning()
        .fetchSingle(ExpenseAccessBA::toExpense);
  }

  public Optional<ExpenseBE> find(final UUID expenseId, final UUID carId) {
    return db.selectFrom(T_EXPENSE)
        .where(isOf(expenseId, carId))
        .fetchOptional(ExpenseAccessBA::toExpense);
  }

  public Optional<ExpenseBE> findByKey(final UUID carId, final String idempotencyKey) {
    return db.selectFrom(T_EXPENSE)
        .where(T_EXPENSE.CAR_ID.eq(carId))
        .and(T_EXPENSE.IDEMPOTENCY_KEY.eq(idempotencyKey))
        .fetchOptional(ExpenseAccessBA::toExpense);
  }

  /**
   * Newest first. One row more than asked for tells whether there is a next page.
   *
   * @param history only the kinds of the service history
   * @param after only those that stand after this place; null for the first page
   */
  public ExpensePageDO findPage(
      final UUID carId, final boolean history, final ExpensePlaceDO after, final int size) {
    final List<ExpenseBE> found =
        db.selectFrom(T_EXPENSE)
            .where(T_EXPENSE.CAR_ID.eq(carId))
            .and(history ? isServiceHistory() : noCondition())
            .and(
                after == null
                    ? noCondition()
                    : row(T_EXPENSE.SPENT_ON, T_EXPENSE.POSITION)
                        .lt(after.spentOn(), after.position()))
            .orderBy(T_EXPENSE.SPENT_ON.desc(), T_EXPENSE.POSITION.desc())
            .limit(size + 1)
            .fetch(ExpenseAccessBA::toExpense);
    final List<ExpenseBE> page = found.subList(0, Math.min(size, found.size()));
    return new ExpensePageDO(page, found.size() > size ? page.getLast().place() : null);
  }

  /**
   * @return the expense as it is now, empty when this car has no such one
   */
  public Optional<ExpenseBE> update(
      final UUID expenseId, final UUID carId, final ExpenseDetailsDO details) {
    return db.update(T_EXPENSE)
        .set(columns(details))
        .where(isOf(expenseId, carId))
        .returning()
        .fetchOptional(ExpenseAccessBA::toExpense);
  }

  /**
   * @return false when this car has no such expense
   */
  public boolean delete(final UUID expenseId, final UUID carId) {
    return db.deleteFrom(T_EXPENSE).where(isOf(expenseId, carId)).execute() == 1;
  }

  /**
   * One row for each kind and month that has expenses, so the database adds up and not we.
   *
   * @param from the first day that counts
   * @param to the last day that counts
   */
  public List<ExpenseCostDO> sumUp(final UUID carId, final LocalDate from, final LocalDate to) {
    final Field<Integer> year = year(T_EXPENSE.SPENT_ON);
    final Field<Integer> month = month(T_EXPENSE.SPENT_ON);
    final Field<BigDecimal> cents = sum(T_EXPENSE.TOTAL_CENTS);
    final Field<Integer> lowestKm = min(T_EXPENSE.ODOMETER_KM);
    final Field<Integer> highestKm = max(T_EXPENSE.ODOMETER_KM);
    return db.select(T_EXPENSE.KIND, year, month, cents, lowestKm, highestKm)
        .from(T_EXPENSE)
        .where(T_EXPENSE.CAR_ID.eq(carId))
        .and(T_EXPENSE.SPENT_ON.between(from, to))
        .groupBy(T_EXPENSE.KIND, year, month)
        .fetch(
            row ->
                new ExpenseCostDO(
                    ExpenseKind.valueOf(row.get(T_EXPENSE.KIND)),
                    YearMonth.of(row.get(year), row.get(month)),
                    row.get(cents).longValueExact(),
                    row.get(lowestKm),
                    row.get(highestKm)));
  }

  private static Condition isOf(final UUID expenseId, final UUID carId) {
    return T_EXPENSE.EXPENSE_ID.eq(expenseId).and(T_EXPENSE.CAR_ID.eq(carId));
  }

  private static Condition isServiceHistory() {
    return T_EXPENSE.KIND.in(ExpenseKind.ofServiceHistory().stream().map(Enum::name).toList());
  }

  /** Written by adding and by changing, so no field is forgotten in one of them. */
  private static Map<Field<?>, Object> columns(final ExpenseDetailsDO details) {
    // Not Map.of: what was left out is null, and has to become empty.
    final Map<Field<?>, Object> columns = new HashMap<>();
    columns.put(T_EXPENSE.KIND, details.kind().name());
    columns.put(T_EXPENSE.SPENT_ON, details.spentOn());
    columns.put(T_EXPENSE.TOTAL_CENTS, details.totalCents());
    columns.put(T_EXPENSE.TITLE, details.title());
    columns.put(T_EXPENSE.ODOMETER_KM, details.odometerKm());
    columns.put(T_EXPENSE.WORKSHOP, details.workshop());
    columns.put(T_EXPENSE.NOTE, details.note());
    return columns;
  }

  private static ExpenseBE toExpense(final Record row) {
    return new ExpenseBE(
        row.get(T_EXPENSE.EXPENSE_ID),
        row.get(T_EXPENSE.POSITION),
        new ExpenseDetailsDO(
            ExpenseKind.valueOf(row.get(T_EXPENSE.KIND)),
            row.get(T_EXPENSE.SPENT_ON),
            row.get(T_EXPENSE.TOTAL_CENTS),
            row.get(T_EXPENSE.TITLE),
            row.get(T_EXPENSE.ODOMETER_KM),
            row.get(T_EXPENSE.WORKSHOP),
            row.get(T_EXPENSE.NOTE)));
  }
}
