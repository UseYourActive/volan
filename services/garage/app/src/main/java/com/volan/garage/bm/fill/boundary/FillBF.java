package com.volan.garage.bm.fill.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.fill.control.FillAccessBA;
import com.volan.garage.bm.fill.control.FillChangesBA;
import com.volan.garage.bm.fill.control.FillReadingBA;
import com.volan.garage.bm.fill.control.FillTakeoverBA;
import com.volan.garage.bm.fill.entity.FillCostDO;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillEntryDO;
import com.volan.garage.bm.fill.entity.FillFindingDO;
import com.volan.garage.bm.fill.entity.FillPageDO;
import com.volan.garage.bm.fill.entity.FillPlaceDO;
import com.volan.garage.bm.fill.entity.FillRequestDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The only door to fills. The door to cars says who may read or change them. */
@ApplicationScoped
public class FillBF {

  private final CarBF cars;
  private final FillChangesBA changes;
  private final FillReadingBA reading;
  private final FillAccessBA access;
  private final FillTakeoverBA takeover;

  public FillBF(
      final CarBF cars,
      final FillChangesBA changes,
      final FillReadingBA reading,
      final FillAccessBA access,
      final FillTakeoverBA takeover) {
    this.cars = cars;
    this.changes = changes;
    this.reading = reading;
    this.access = access;
    this.takeover = takeover;
  }

  public FillPageDO list(
      final UUID carId, final String personId, final FillPlaceDO after, final int size) {
    return reading.page(cars.getToRead(carId, personId).car().id(), after, size);
  }

  /**
   * What the fills of a car cost from one day to another, both included, added up by the database.
   */
  public List<FillCostDO> costs(
      final UUID carId, final String personId, final LocalDate from, final LocalDate to) {
    return access.sumUp(cars.getToRead(carId, personId).car().id(), from, to);
  }

  public MeasuredFillDO add(final FillRequestDO request) {
    return changes.add(request);
  }

  public MeasuredFillDO change(
      final UUID fillId, final UUID carId, final String ownerId, final FillDetailsDO details) {
    return changes.change(fillId, carId, ownerId, details);
  }

  public void delete(final UUID fillId, final UUID carId, final String ownerId) {
    changes.delete(fillId, carId, ownerId);
  }

  /** Says of each entry of an import what would happen to it, in their order. Saves nothing. */
  public List<FillFindingDO> checkTakeover(
      final UUID carId, final String ownerId, final List<FillEntryDO> entries) {
    return takeover.check(carId, ownerId, entries);
  }

  /**
   * Saves the entries of an import, in the transaction of the caller.
   *
   * @return false when one of them is not new; then none was saved
   */
  public boolean takeOver(
      final UUID importId,
      final UUID carId,
      final String ownerId,
      final List<FillEntryDO> entries) {
    return takeover.add(importId, carId, ownerId, entries);
  }

  /** How many fills of an import are still there. The caller knows whose import it is. */
  public int countOfImport(final UUID importId) {
    return access.countOfImport(importId);
  }

  /**
   * For features that keep something of a fill.
   *
   * @throws com.volan.commons.error.NotFoundException when the car of this person has no such fill
   */
  public void checkExists(final UUID fillId, final UUID carId, final String ownerId) {
    if (access.find(fillId, cars.get(carId, ownerId).id()).isEmpty()) {
      throw FillChangesBA.notFound(fillId);
    }
  }
}
