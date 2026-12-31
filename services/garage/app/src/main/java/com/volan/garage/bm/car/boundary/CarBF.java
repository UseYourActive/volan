package com.volan.garage.bm.car.boundary;

import com.volan.garage.bm.car.control.CarAccessBA;
import com.volan.garage.bm.car.control.CarChangesBA;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarPageDO;
import com.volan.garage.bm.car.entity.CarRequestDO;
import jakarta.enterprise.context.ApplicationScoped;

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

  public CarPageDO list(final String ownerId, final Long after, final int size) {
    return access.findPage(ownerId, after, size);
  }
}
