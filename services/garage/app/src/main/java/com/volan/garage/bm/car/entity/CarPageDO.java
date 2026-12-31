package com.volan.garage.bm.car.entity;

import java.util.List;

/**
 * One page of the list.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record CarPageDO(List<CarBE> cars, Long nextAfter) {

  public CarPageDO {
    cars = List.copyOf(cars);
  }
}
