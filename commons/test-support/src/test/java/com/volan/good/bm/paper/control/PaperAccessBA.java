package com.volan.good.bm.paper.control;

import com.volan.good.bm.car.boundary.CarBF;
import com.volan.good.generated.db.TPaper;
import java.time.Clock;

public class PaperAccessBA {

  public String write(final CarBF cars, final Clock clock) {
    return TPaper.TABLE.getName() + cars.get(clock);
  }
}
