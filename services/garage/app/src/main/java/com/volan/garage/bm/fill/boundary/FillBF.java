package com.volan.garage.bm.fill.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.fill.control.FillAccessBA;
import com.volan.garage.bm.fill.control.FillChangesBA;
import com.volan.garage.bm.fill.control.FillReadingBA;
import com.volan.garage.bm.fill.entity.FillCostDO;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillPageDO;
import com.volan.garage.bm.fill.entity.FillPlaceDO;
import com.volan.garage.bm.fill.entity.FillRequestDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The only door to fills. The door to cars says whose they are. */
@ApplicationScoped
public class FillBF {

  private final CarBF cars;
  private final FillChangesBA changes;
  private final FillReadingBA reading;
  private final FillAccessBA access;

  public FillBF(
      final CarBF cars,
      final FillChangesBA changes,
      final FillReadingBA reading,
      final FillAccessBA access) {
    this.cars = cars;
    this.changes = changes;
    this.reading = reading;
    this.access = access;
  }

  public FillPageDO list(
      final UUID carId, final String ownerId, final FillPlaceDO after, final int size) {
    return reading.page(cars.get(carId, ownerId).id(), after, size);
  }

  /**
   * What the fills of a car cost from one day to another, both included, added up by the database.
   */
  public List<FillCostDO> costs(
      final UUID carId, final String ownerId, final LocalDate from, final LocalDate to) {
    return access.sumUp(cars.get(carId, ownerId).id(), from, to);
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
