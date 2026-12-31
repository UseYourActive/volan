package com.volan.good.bm.car.control;

import com.volan.good.bm.car.entity.CarBE;
import com.volan.good.generated.db.TCar;
import java.time.Clock;
import java.time.Instant;

public class CarAccessBA {

  public CarBE find(final Clock clock) {
    return new CarBE(TCar.TABLE.getName() + Instant.now(clock));
  }
}
