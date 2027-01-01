package com.volan.garage.bm.car.control;

import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotAllowedException;
import com.volan.commons.error.NotFoundException;
import com.volan.commons.messaging.Outbox;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.car.entity.CarErrorCode;
import com.volan.garage.bm.car.entity.CarRequestDO;
import io.opentelemetry.api.common.AttributeKey;
import io.opentelemetry.api.common.Attributes;
import io.opentelemetry.api.metrics.LongCounter;
import io.opentelemetry.api.metrics.Meter;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of a car. Each method is one transaction: the new state and the event about it are
 * written together or not at all.
 */
@ApplicationScoped
@Transactional
public class CarChangesBA {

  private static final Logger LOG = Logger.getLogger(CarChangesBA.class);

  private final CarAccessBA access;
  private final CarYearBA year;
  private final CarMakeBA make;
  private final Outbox outbox;
  private final Clock clock;
  private final LongCounter counter;

  public CarChangesBA(
      final CarAccessBA access,
      final CarYearBA year,
      final CarMakeBA make,
      final Outbox outbox,
      final Clock clock,
      final Meter meter) {
    this.access = access;
    this.year = year;
    this.make = make;
    this.outbox = outbox;
    this.clock = clock;
    this.counter = meter.counterBuilder("cars.changes").build();
  }

  /** A repeated click gets the first car. */
  public CarBE add(final CarRequestDO asked) {
    year.check(asked.details());
    final CarRequestDO request = asked.with(make.accepted(asked.details(), null));
    final CarBE car =
        new CarBE(UUID.randomUUID(), request.ownerId(), request.details(), now(), null);
    if (access.insert(car, request.idempotencyKey())) {
      announce("CarAdded", car);
      return car;
    }
    final CarBE earlier =
        make.listed(access.findByKey(request.ownerId(), request.idempotencyKey()).orElseThrow());
    if (!request.asksFor(earlier)) {
      throw new ConflictException(
          CarErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to a car with other details");
    }
    return earlier;
  }

  /** The same content again changes nothing, so the others hear nothing. */
  public CarBE change(final UUID carId, final String personId, final CarDetailsDO details) {
    year.check(details);
    final CarBE car = make.listed(getForChangeByOwner(carId, personId));
    final CarDetailsDO accepted = make.accepted(details, car.details());
    if (accepted.equals(car.details())) {
      return car;
    }
    final CarBE changed = car.with(accepted);
    access.update(changed);
    announce("CarChanged", changed);
    return changed;
  }

  /** The car cannot be archived by somebody else until the transaction ends. */
  public CarBE getForChange(final UUID carId, final String ownerId) {
    return inUse(lock(carId, ownerId));
  }

  /** The same, but whoever may read the car hears that it is not theirs to change. */
  public CarBE getForChangeByOwner(final UUID carId, final String personId) {
    return inUse(lockByOwner(carId, personId));
  }

  private static CarBE inUse(final CarBE car) {
    if (car.isArchived()) {
      throw new ConflictException(CarErrorCode.CAR_ARCHIVED, "This car is archived: " + car.id());
    }
    return car;
  }

  /** Again keeps the first moment, and the others hear nothing. */
  public CarBE archive(final UUID carId, final String personId) {
    final CarBE car = lockByOwner(carId, personId);
    if (car.isArchived()) {
      return make.listed(car);
    }
    final CarBE archived = car.archived(now());
    access.update(archived);
    announce("CarArchived", archived);
    return make.listed(archived);
  }

  /** For a car in use nothing happens, and the others hear nothing. */
  public void restore(final UUID carId, final String personId) {
    final CarBE car = lockByOwner(carId, personId);
    if (car.isArchived()) {
      final CarBE restored = car.restored();
      access.update(restored);
      announce("CarRestored", restored);
    }
  }

  /** Also an archived one. Nobody else can change the car until the transaction ends. */
  public CarBE lock(final UUID carId, final String ownerId) {
    return access.findForChange(carId, ownerId).orElseThrow(() -> notFound(carId));
  }

  /** Nobody waits for the lock of a car that is not theirs. */
  private CarBE lockByOwner(final UUID carId, final String personId) {
    return access
        .findForChange(carId, personId)
        .orElseThrow(
            () ->
                access.findReadable(carId, personId).isPresent()
                    ? new NotAllowedException(
                        CarErrorCode.CAR_NOT_YOURS, "Only its owner changes this: " + carId)
                    : notFound(carId));
  }

  /** The same, whoever owns it. */
  public CarBE lockOfAnybody(final UUID carId) {
    return access.findOfAnybodyForChange(carId).orElseThrow(() -> notFound(carId));
  }

  /** As exact as the database, so the first answer and later ones are the same. */
  private Instant now() {
    return clock.instant().truncatedTo(ChronoUnit.MICROS);
  }

  /** The same for a car of somebody else: that it exists is not said. */
  public static NotFoundException notFound(final UUID carId) {
    return new NotFoundException(CarErrorCode.CAR_NOT_FOUND, "There is no car " + carId);
  }

  private void announce(final String event, final CarBE car) {
    outbox.append(event, car.id().toString(), new Payload(car.id(), car.ownerId()));
    counter.add(1, Attributes.of(AttributeKey.stringKey("event"), event));
    LOG.infof("%s: car %s", event, car.id());
  }

  /**
   * What other services read, described in api-management/offered/events. What the owner says about
   * the car stays here: name and plate are personal.
   */
  record Payload(UUID carId, String ownerId) {}
}
