package com.volan.good.bm.car.boundary;

import com.volan.good.bm.car.control.CarAccessBA;
import com.volan.good.bm.car.entity.CarBE;
import com.volan.good.integration.makelist.boundary.MakeListESI;
import java.time.Clock;

public class CarBF {

  private final CarAccessBA access = new CarAccessBA();
  private final MakeListESI makes = new MakeListESI();

  public CarBE get(final Clock clock) {
    return makes.count() > 0 ? access.find(clock) : null;
  }
}
