package com.volan.garage.bm.car.control;

import com.volan.commons.error.ConflictException;
import com.volan.commons.messaging.Outbox;
import com.volan.garage.bm.car.entity.CarBE;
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
  private final Outbox outbox;
  private final Clock clock;
  private final LongCounter counter;

  public CarChangesBA(
      final CarAccessBA access, final Outbox outbox, final Clock clock, final Meter meter) {
    this.access = access;
    this.outbox = outbox;
    this.clock = clock;
    this.counter = meter.counterBuilder("cars.changes").build();
  }

  /** A repeated click gets the first car. */
  public CarBE add(final CarRequestDO request) {
    final CarBE car =
        new CarBE(
            UUID.randomUUID(),
            request.ownerId(),
            request.name(),
            request.plate(),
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

  private void announce(final String event, final CarBE car) {
    outbox.append(event, car.id().toString(), new Payload(car.id(), car.ownerId()));
    counter.add(1, Attributes.of(AttributeKey.stringKey("event"), event));
    LOG.infof("%s: car %s", event, car.id());
  }

  /**
   * What other services read, described in api-management/offered/events. Name and plate are
   * personal and stay here.
   */
  record Payload(UUID carId, String ownerId) {}
}
