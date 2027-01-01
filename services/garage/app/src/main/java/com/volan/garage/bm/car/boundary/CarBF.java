package com.volan.garage.bm.car.boundary;

import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.car.control.CarAccessBA;
import com.volan.garage.bm.car.control.CarChangesBA;
import com.volan.garage.bm.car.control.CarMakeBA;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.car.entity.CarPageDO;
import com.volan.garage.bm.car.entity.CarRequestDO;
import com.volan.garage.bm.car.entity.ReadableCarDO;
import com.volan.garage.bm.car.entity.ReadableCarPageDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

/**
 * The only door to cars. Every question about one car is for its owner only, except {@link
 * #getToRead} and {@link #open}, which also answer whoever the car is shared with, and {@link
 * #lockForSharing}.
 */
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

  /**
   * Only the owner changes it.
   *
   * @throws com.volan.commons.error.NotAllowedException when this person may only read it, as also
   *     by {@link #archive} and {@link #restore}
   */
  public CarBE change(final UUID carId, final String personId, final CarDetailsDO details) {
    return changes.change(carId, personId, details);
  }

  /** Like {@link #getToRead}, with make and model as the lists have them now. */
  public ReadableCarDO open(final UUID carId, final String personId) {
    final ReadableCarDO saved = getToRead(carId, personId);
    return new ReadableCarDO(make.listed(saved.car()), saved.right());
  }

  /**
   * For features that show something of a car to everybody who may read it: its owner, and whoever
   * it is shared with at this moment.
   *
   * @throws NotFoundException for everybody else
   */
  public ReadableCarDO getToRead(final UUID carId, final String personId) {
    return access.findReadable(carId, personId).orElseThrow(() -> notFound(carId));
  }

  /**
   * For features that need the car and not what it is called: make and model are as they were
   * saved, like in every method for other features, which spares looking into the lists. For the
   * owner only: whoever the car is shared with gets the same answer as a stranger.
   */
  public CarBE get(final UUID carId, final String ownerId) {
    return access.find(carId, ownerId).orElseThrow(() -> CarChangesBA.notFound(carId));
  }

  public CarBE archive(final UUID carId, final String personId) {
    return changes.archive(carId, personId);
  }

  public void restore(final UUID carId, final String personId) {
    changes.restore(carId, personId);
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
   * Like {@link #getForChange}, for changing something that whoever the car is shared with may
   * read.
   *
   * @throws com.volan.commons.error.NotAllowedException when this person may only read the car
   */
  public CarBE getForChangeByOwner(final UUID carId, final String personId) {
    return changes.getForChangeByOwner(carId, personId);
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
   * The cars that this person may read, their own and the shared ones, newest first. With make and
   * model as the lists have them now.
   *
   * @param archived only the archived ones, or only those in use
   */
  public ReadableCarPageDO list(
      final String personId, final boolean archived, final Long after, final int size) {
    final ReadableCarPageDO saved = access.findReadablePage(personId, archived, after, size);
    final var listed = make.listed(saved.cars().stream().map(ReadableCarDO::car).toList());
    final var cars =
        IntStream.range(0, listed.size())
            .mapToObj(i -> new ReadableCarDO(listed.get(i), saved.cars().get(i).right()))
            .toList();
    return new ReadableCarPageDO(cars, saved.nextAfter());
  }

  /**
   * For features that look at all cars of an owner at once. Newest first, without archived ones and
   * without those that are shared with them.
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
