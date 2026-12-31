package com.volan.bad.bm.car.control;

import com.volan.bad.api.car.v1.boundary.CarResource;
import com.volan.bad.bm.car.boundary.CarAccessBA;
import com.volan.bad.bm.paper.control.PaperWriter;
import com.volan.bad.generated.db.TCar;
import jakarta.inject.Inject;
import java.time.Instant;

/** Breaks the direction, the border of the feature, injection and the clock. */
public class CostRules {

  @Inject CarAccessBA repository;
  CarResource resource;
  PaperWriter papers;
  Object table = TCar.TABLE;
  Instant now = Instant.now();
}
