package com.volan.garage.bm.car.boundary;

import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.car.control.CarAccessBA;
import com.volan.garage.bm.car.control.CarChangesBA;
import com.volan.garage.bm.car.control.CarMakeBA;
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
  private final CarMakeBA make;

  public CarBF(final CarChangesBA changes, final CarAccessBA access, final CarMakeBA make) {
    this.changes = changes;
    this.access = access;
    this.make = make;
  }

  public CarBE add(final CarRequestDO request) {
    return changes.add(request);
  }

  public CarBE change(final UUID carId, final String ownerId, final CarDetailsDO details) {
    return changes.change(carId, ownerId, details);
  }

  /** With make and model as the lists have them now. */
  public CarBE open(final UUID carId, final String ownerId) {
    return make.listed(get(carId, ownerId));
  }

  /**
   * For features that need the car and not what it is called: make and model are as they were
   * saved, like in every method for other features, which spares looking into the lists.
   */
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
   * @throws NotFoundException when this person has no such car
   * @throws com.volan.commons.error.ConflictException when it is archived
   */
  public CarBE getForChange(final UUID carId, final String ownerId) {
    return changes.getForChange(carId, ownerId);
  }

  /**
   * Like {@link #getForChange}, but an archived car is not refused: for what has to work for it
   * too, such as ending a sharing.
   */
  public CarBE getAndLock(final UUID carId, final String ownerId) {
    return changes.lock(carId, ownerId);
  }

  /**
   * The car of anybody, also an archived one, locked until the transaction of the caller ends. Only
   * for sharing a car, which first checks that the person has a code for it or has the car; nothing
   * of the car but its id may be answered.
   */
  public CarBE lockForSharing(final UUID carId) {
    return changes.lockOfAnybody(carId);
  }

  /** The answer for a car that does not exist, also for one that the caller may not know of. */
  public static NotFoundException notFound(final UUID carId) {
    return CarChangesBA.notFound(carId);
  }

  /**
   * With make and model as the lists have them now.
   *
   * @param archived only the archived ones, or only those in use
   */
  public CarPageDO list(
      final String ownerId, final boolean archived, final Long after, final int size) {
    final CarPageDO saved = access.findPage(ownerId, archived, after, size);
    return new CarPageDO(make.listed(saved.cars()), saved.nextAfter());
  }

  /**
   * For features that look at all cars of a person at once. Newest first, without archived ones.
   */
  public List<CarBE> listInUse(final String ownerId) {
    return access.findInUse(ownerId);
  }

  /**
   * The cars in use of all people, newest first. Only for work that the service does by itself,
   * such as making reminders: never call it for a request, which may see only the cars of its
   * caller.
   */
  public CarPageDO listInUseOfEverybody(final Long after, final int size) {
    return access.findPageOfEverybody(after, size);
  }
}
