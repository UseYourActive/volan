package com.volan.garage.bm.fill.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.fill.control.FillChangesBA;
import com.volan.garage.bm.fill.control.FillReadingBA;
import com.volan.garage.bm.fill.entity.FillDetailsDO;
import com.volan.garage.bm.fill.entity.FillPageDO;
import com.volan.garage.bm.fill.entity.FillPlaceDO;
import com.volan.garage.bm.fill.entity.FillRequestDO;
import com.volan.garage.bm.fill.entity.MeasuredFillDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.UUID;

/** The only door to fills. The door to cars says whose they are. */
@ApplicationScoped
public class FillBF {

  private final CarBF cars;
  private final FillChangesBA changes;
  private final FillReadingBA reading;

  public FillBF(final CarBF cars, final FillChangesBA changes, final FillReadingBA reading) {
    this.cars = cars;
    this.changes = changes;
    this.reading = reading;
  }

  public FillPageDO list(
      final UUID carId, final String ownerId, final FillPlaceDO after, final int size) {
    return reading.page(cars.get(carId, ownerId).id(), after, size);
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
}
