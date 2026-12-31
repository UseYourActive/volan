package com.volan.garage.bm.paper.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.paper.control.PaperChangesBA;
import com.volan.garage.bm.paper.control.PaperReadingBA;
import com.volan.garage.bm.paper.entity.MarkedPaperDO;
import com.volan.garage.bm.paper.entity.PaperDetailsDO;
import com.volan.garage.bm.paper.entity.PaperPageDO;
import com.volan.garage.bm.paper.entity.PaperPlaceDO;
import com.volan.garage.bm.paper.entity.PaperRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.UUID;

/** The only door to papers. The door to cars says whose they are. */
@ApplicationScoped
public class PaperBF {

  private final CarBF cars;
  private final PaperChangesBA changes;
  private final PaperReadingBA reading;

  public PaperBF(final CarBF cars, final PaperChangesBA changes, final PaperReadingBA reading) {
    this.cars = cars;
    this.changes = changes;
    this.reading = reading;
  }

  public PaperPageDO list(
      final UUID carId, final String ownerId, final PaperPlaceDO after, final int size) {
    return reading.page(cars.get(carId, ownerId).id(), after, size);
  }

  public MarkedPaperDO add(final PaperRequestDO request) {
    return changes.add(request);
  }

  public MarkedPaperDO change(
      final UUID paperId, final UUID carId, final String ownerId, final PaperDetailsDO details) {
    return changes.change(paperId, carId, ownerId, details);
  }

  public void delete(final UUID paperId, final UUID carId, final String ownerId) {
    changes.delete(paperId, carId, ownerId);
  }
}
