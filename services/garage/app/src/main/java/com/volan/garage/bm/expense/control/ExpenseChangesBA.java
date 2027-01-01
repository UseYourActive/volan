package com.volan.garage.bm.expense.control;

import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.expense.entity.ExpenseBE;
import com.volan.garage.bm.expense.entity.ExpenseDetailsDO;
import com.volan.garage.bm.expense.entity.ExpenseErrorCode;
import com.volan.garage.bm.expense.entity.ExpenseRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.util.Optional;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of an expense, each in one transaction. It begins with {@link
 * CarBF#getForChangeByOwner}, which lets changes of the same car wait for each other: so a look for
 * the key is enough. The log gets numbers only, never what the owner wrote.
 */
@ApplicationScoped
@Transactional
public class ExpenseChangesBA {

  private static final Logger LOG = Logger.getLogger(ExpenseChangesBA.class);

  private final CarBF cars;
  private final ExpenseAccessBA access;
  private final ExpenseDayBA day;

  public ExpenseChangesBA(final CarBF cars, final ExpenseAccessBA access, final ExpenseDayBA day) {
    this.cars = cars;
    this.access = access;
    this.day = day;
  }

  /** A repeated click gets the first expense. */
  public ExpenseBE add(final ExpenseRequestDO request) {
    final UUID carId = cars.getForChangeByOwner(request.carId(), request.ownerId()).id();
    day.check(request.details().spentOn());
    final Optional<ExpenseBE> earlier = access.findByKey(carId, request.idempotencyKey());
    if (earlier.isPresent()) {
      return repeated(request, earlier.get());
    }
    final ExpenseBE added =
        access.insert(UUID.randomUUID(), carId, request.idempotencyKey(), request.details());
    LOG.infof("Expense %s of car %s was added", added.id(), carId);
    return added;
  }

  private static ExpenseBE repeated(final ExpenseRequestDO request, final ExpenseBE earlier) {
    if (!request.asksFor(earlier)) {
      throw new ConflictException(
          ExpenseErrorCode.IDEMPOTENCY_KEY_REUSED,
          "This key belongs to an expense with other details");
    }
    return earlier;
  }

  public ExpenseBE change(
      final UUID expenseId, final UUID carId, final String ownerId, final ExpenseDetailsDO wanted) {
    cars.getForChangeByOwner(carId, ownerId);
    day.check(wanted.spentOn());
    final ExpenseBE changed =
        access.update(expenseId, carId, wanted).orElseThrow(() -> notFound(expenseId));
    LOG.infof("Expense %s of car %s was changed", expenseId, carId);
    return changed;
  }

  public void delete(final UUID expenseId, final UUID carId, final String ownerId) {
    cars.getForChangeByOwner(carId, ownerId);
    if (!access.delete(expenseId, carId)) {
      throw notFound(expenseId);
    }
    LOG.infof("Expense %s of car %s was deleted", expenseId, carId);
  }

  /** The same for an expense of another car: that it exists is not said. */
  public static NotFoundException notFound(final UUID expenseId) {
    return new NotFoundException(
        ExpenseErrorCode.EXPENSE_NOT_FOUND, "There is no expense " + expenseId);
  }
}
