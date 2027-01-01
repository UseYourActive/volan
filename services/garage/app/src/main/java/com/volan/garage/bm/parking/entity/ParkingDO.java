package com.volan.garage.bm.parking.entity;

import java.util.List;

public record ParkingDO(ParkingMessageDO message, List<ParkingCityDO> cities) {}
