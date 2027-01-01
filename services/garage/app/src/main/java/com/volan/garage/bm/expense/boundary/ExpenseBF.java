package com.volan.garage.bm.expense.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.expense.control.ExpenseAccessBA;
import com.volan.garage.bm.expense.control.ExpenseChangesBA;
import com.volan.garage.bm.expense.entity.ExpenseBE;
import com.volan.garage.bm.expense.entity.ExpenseCostDO;
import com.volan.garage.bm.expense.entity.ExpenseDetailsDO;
import com.volan.garage.bm.expense.entity.ExpensePageDO;
import com.volan.garage.bm.expense.entity.ExpensePlaceDO;
import com.volan.garage.bm.expense.entity.ExpenseRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The only door to expenses. The door to cars says who may read or change them. */
@ApplicationScoped
public class ExpenseBF {

  private final CarBF cars;
  private final ExpenseChangesBA changes;
  private final ExpenseAccessBA access;

  public ExpenseBF(final CarBF cars, final ExpenseChangesBA changes, final ExpenseAccessBA access) {
    this.cars = cars;
    this.changes = changes;
    this.access = access;
  }

  /**
   * @param history only the service history, or every expense
   */
  public ExpensePageDO list(
      final UUID carId,
      final String personId,
      final boolean history,
      final ExpensePlaceDO after,
      final int size) {
    return access.findPage(cars.getToRead(carId, personId).car().id(), history, after, size);
  }

  /**
   * What the expenses of a car cost from one day to another, both included, added up by the
   * database.
   */
  public List<ExpenseCostDO> costs(
      final UUID carId, final String personId, final LocalDate from, final LocalDate to) {
    return access.sumUp(cars.getToRead(carId, personId).car().id(), from, to);
  }

  public ExpenseBE add(final ExpenseRequestDO request) {
    return changes.add(request);
  }

  public ExpenseBE change(
      final UUID expenseId,
      final UUID carId,
      final String ownerId,
      final ExpenseDetailsDO details) {
    return changes.change(expenseId, carId, ownerId, details);
  }

  public void delete(final UUID expenseId, final UUID carId, final String ownerId) {
    changes.delete(expenseId, carId, ownerId);
  }

  /**
   * For features that keep something of an expense.
   *
   * @throws com.volan.commons.error.NotFoundException when the car of this person has no such
   *     expense
   */
  public void checkExists(final UUID expenseId, final UUID carId, final String ownerId) {
    if (access.find(expenseId, cars.get(carId, ownerId).id()).isEmpty()) {
      throw ExpenseChangesBA.notFound(expenseId);
    }
  }
}
