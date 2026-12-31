package com.volan.garage.bm.car.boundary;

import com.volan.garage.bm.car.control.CarAccessBA;
import com.volan.garage.bm.car.control.CarChangesBA;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.car.entity.CarPageDO;
import com.volan.garage.bm.car.entity.CarRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;

/** The only door to cars. */
@ApplicationScoped
public class CarBF {

  private final CarChangesBA changes;
  private final CarAccessBA access;

  public CarBF(final CarChangesBA changes, final CarAccessBA access) {
    this.changes = changes;
    this.access = access;
  }

  public CarBE add(final CarRequestDO request) {
    return changes.add(request);
  }

  public CarBE change(final UUID carId, final String ownerId, final CarDetailsDO details) {
    return changes.change(carId, ownerId, details);
  }

  public CarBE get(final UUID carId, final String ownerId) {
    return access.find(carId, ownerId).orElseThrow(() -> CarChangesBA.notFound(carId));
  }

  public CarBE archive(final UUID carId, final String ownerId) {
    return changes.archive(carId, ownerId);
  }

  public void restore(final UUID carId, final String ownerId) {
    changes.restore(carId, ownerId);
  }

  /**
   * For features that change something of a car, such as its papers. Called in their transaction,
   * it keeps the car from being archived until that ends.
   *
   * @throws com.volan.commons.error.NotFoundException when this person has no such car
   * @throws com.volan.commons.error.ConflictException when it is archived
   */
  public CarBE getForChange(final UUID carId, final String ownerId) {
    return changes.getForChange(carId, ownerId);
  }

  /**
   * @param archived only the archived ones, or only those in use
   */
  public CarPageDO list(
      final String ownerId, final boolean archived, final Long after, final int size) {
    return access.findPage(ownerId, archived, after, size);
  }

  /**
   * For features that look at all cars of a person at once. Newest first, without archived ones.
   */
  public List<CarBE> listInUse(final String ownerId) {
    return access.findInUse(ownerId);
  }
}
