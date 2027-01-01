package com.volan.garage.bm.car.entity;

import java.util.List;

/**
 * One page of the cars that a person may read.
 *
 * @param nextAfter where the next page starts, null on the last one
 */
public record ReadableCarPageDO(List<ReadableCarDO> cars, Long nextAfter) {

  public ReadableCarPageDO {
    cars = List.copyOf(cars);
  }
}
