package com.volan.garage.bm.car.entity;

/** A car as one person may read it: their own, or one that is shared with them. */
public record ReadableCarDO(CarBE car, CarRight right) {}
