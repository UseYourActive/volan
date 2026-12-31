package com.volan.good.api.car.v1.boundary;

import com.volan.good.bm.car.boundary.CarBF;
import com.volan.good.generated.contract.CarResponse;
import jakarta.ws.rs.Path;
import java.time.Clock;

@Path("/cars")
public class CarResource {

  public CarResponse get(final CarBF cars, final Clock clock) {
    return new CarResponse(cars.get(clock).id());
  }
}
