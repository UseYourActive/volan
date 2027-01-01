package com.volan.garage.bm.fill.control;

import com.volan.commons.error.BusinessException;
import com.volan.commons.error.ConflictException;
import com.volan.commons.error.NotFoundException;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.fill.entity.FillBE;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillErrorCode;
import com.volan.garage.bm.fill.entity.FillRequestDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.util.Optional;
import java.util.UUID;
import org.jboss.logging.Logger;

/**
 * Every change of a fill, each in one transaction. It begins with {@link
 * CarBF#getForChangeByOwner}, which lets changes of the same car wait for each other: so the
 * kilometres still fit when they are written, and a look for the key is enough.
 */
@ApplicationScoped
@Transactional
public class FillChangesBA {

  private static final Logger LOG = Logger.getLogger(FillChangesBA.class);

  private final CarBF cars;
  private final FillAccessBA access;
  private final FillReadingBA reading;
  private final FillDayBA day;

  public FillChangesBA(
      final CarBF cars,
      final FillAccessBA access,
      final FillReadingBA reading,
      final FillDayBA day) {
    this.cars = cars;
    this.access = access;
    this.reading = reading;
    this.day = day;
  }

  /** A repeated click gets the first fill. */
  public MeasuredFillDO add(final FillRequestDO request) {
    day.check(request.details().filledOn());
    final CarBE car = cars.getForChangeByOwner(request.carId(), request.ownerId());
    final Optional<FillBE> earlier = access.findByKey(car.id(), request.idempotencyKey());
    if (earlier.isPresent()) {
      return repeated(request, earlier.get());
    }
    final FillDetailsDO details = fitting(car, request.details(), null);
    final UUID fillId = UUID.randomUUID();
    access.insert(fillId, car.id(), request.idempotencyKey(), details);
    LOG.infof("Fill %s of car %s was noted", fillId, car.id());
    return reading.get(fillId, car.id());
  }

  private MeasuredFillDO repeated(final FillRequestDO request, final FillBE earlier) {
    if (!request.asksFor(earlier)) {
      throw new ConflictException(
          FillErrorCode.IDEMPOTENCY_KEY_REUSED, "This key belongs to a fill with other details");
    }
    return reading.get(earlier.id(), request.carId());
  }

  public MeasuredFillDO change(
      final UUID fillId, final UUID carId, final String ownerId, final FillDetailsDO wanted) {
    day.check(wanted.filledOn());
    final CarBE car = cars.getForChangeByOwner(carId, ownerId);
    access.find(fillId, carId).orElseThrow(() -> notFound(fillId));
    access.update(fillId, carId, fitting(car, wanted, fillId));
    LOG.infof("Fill %s of car %s was changed", fillId, carId);
    return reading.get(fillId, carId);
  }

  public void delete(final UUID fillId, final UUID carId, final String ownerId) {
    cars.getForChangeByOwner(carId, ownerId);
    if (!access.delete(fillId, carId)) {
      throw notFound(fillId);
    }
    LOG.infof("Fill %s of car %s was deleted", fillId, carId);
  }

  /**
   * @param fillId the fill that is changed, null for a new one
   */
  private FillDetailsDO fitting(final CarBE car, final FillDetailsDO wanted, final UUID fillId) {
    final FillDetailsDO details = wanted.withFuelIfMissing(car.details().fuel());
    if (details.fuel() == null) {
      throw new BusinessException(
          FillErrorCode.FUEL_MISSING, "Neither the fill nor the car says a fuel");
    }
    if (access.contradicts(car.id(), details, fillId)) {
      throw new BusinessException(
          FillErrorCode.ODOMETER_DOES_NOT_FIT,
          "An earlier day has more kilometres, or a later one fewer");
    }
    return details;
  }

  /** The same for a fill of another car: that it exists is not said. */
  public static NotFoundException notFound(final UUID fillId) {
    return new NotFoundException(FillErrorCode.FILL_NOT_FOUND, "There is no fill " + fillId);
  }
}
