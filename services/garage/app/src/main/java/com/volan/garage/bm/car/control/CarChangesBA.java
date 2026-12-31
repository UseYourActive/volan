package com.volan.garage.bm.car.control;

import com.volan.commons.error.ConflictException;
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
  private final Outbox outbox;
  private final Clock clock;
  private final LongCounter counter;

  public CarChangesBA(
      final CarAccessBA access,
      final CarYearBA year,
      final Outbox outbox,
      final Clock clock,
      final Meter meter) {
    this.access = access;
    this.year = year;
    this.outbox = outbox;
    this.clock = clock;
    this.counter = meter.counterBuilder("cars.changes").build();
  }

  /** A repeated click gets the first car. */
  public CarBE add(final CarRequestDO request) {
    year.check(request.details());
    final CarBE car =
        new CarBE(
            UUID.randomUUID(),
            request.ownerId(),
            request.details(),
            // As exact as the database, so the first answer and later ones are the same.
            clock.instant().truncatedTo(ChronoUnit.MICROS));
    if (access.insert(car, request.idempotencyKey())) {
      announce("CarAdded", car);
      return car;
    }
    final CarBE earlier =
        access.findByKey(request.ownerId(), request.idempotencyKey()).orElseThrow();
    if (!request.asksFor(earlier)) {
      throw new ConflictException(
          CarErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to a car with other details");
    }
    return earlier;
  }

  /** The same content again changes nothing, so the others hear nothing. */
  public CarBE change(final UUID carId, final String ownerId, final CarDetailsDO details) {
    year.check(details);
    final CarBE car = access.findForChange(carId, ownerId).orElseThrow(() -> notFound(carId));
    if (details.equals(car.details())) {
      return car;
    }
    final CarBE changed = car.with(details);
    access.update(changed);
    announce("CarChanged", changed);
    return changed;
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
