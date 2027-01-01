package com.volan.garage.bm.share.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.share.control.ShareAccessBA;
import com.volan.garage.bm.share.control.ShareChangesBA;
import com.volan.garage.bm.share.entity.NewShareDO;
import com.volan.garage.bm.share.entity.ShareBE;
import com.volan.garage.bm.share.entity.ShareDetailsDO;
import com.volan.garage.bm.share.entity.ShareRequestDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

/**
 * The only door to sharings: with whom the owner of a car shares it. What a sharing opens, the door
 * to cars knows by the view v_car_reader.
 */
@ApplicationScoped
public class ShareBF {

  private final CarBF cars;
  private final ShareChangesBA changes;
  private final ShareAccessBA access;
  private final Clock clock;

  public ShareBF(
      final CarBF cars,
      final ShareChangesBA changes,
      final ShareAccessBA access,
      final Clock clock) {
    this.cars = cars;
    this.changes = changes;
    this.access = access;
    this.clock = clock;
  }

  /** Only here is the code known. */
  public NewShareDO add(final ShareRequestDO request) {
    return changes.add(request);
  }

  /** For the owner: the codes that wait and the people who have the car. */
  public List<ShareBE> list(final UUID carId, final String ownerId) {
    return access.findOpen(cars.get(carId, ownerId).id(), clock.instant());
  }

  public ShareBE change(
      final UUID carId, final String ownerId, final UUID shareId, final ShareDetailsDO details) {
    return changes.change(carId, ownerId, shareId, details);
  }

  /** Ends it for the person, or takes back a code that nobody used. */
  public void end(final UUID carId, final String ownerId, final UUID shareId) {
    changes.end(carId, ownerId, shareId);
  }

  /**
   * @return the id of the car
   */
  public UUID takeOver(final String code, final String personId) {
    return changes.takeOver(code, personId);
  }

  public void leave(final UUID carId, final String personId) {
    changes.leave(carId, personId);
  }
}
