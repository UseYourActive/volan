package com.volan.garage.bm.parking.boundary;

import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.parking.control.ParkingCitiesBA;
import com.volan.garage.bm.parking.control.ParkingMessageBA;
import com.volan.garage.bm.parking.entity.ParkingDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import jakarta.enterprise.context.ApplicationScoped;
import java.time.LocalDate;
import java.util.UUID;

/** How parking is paid by message. Nothing of it is stored, and the plate is never logged. */
@ApplicationScoped
public class ParkingBF {

  private final CarBF cars;
  private final ParkingMessageBA messages;
  private final ParkingCitiesBA cities;

  public ParkingBF(
      final CarBF cars, final ParkingMessageBA messages, final ParkingCitiesBA cities) {
    this.cars = cars;
    this.messages = messages;
    this.cities = cities;
  }

  /**
   * Also for an archived car, because nothing is changed.
   *
   * @throws com.volan.commons.error.NotFoundException when this person has no such car
   */
  public ParkingDO get(final UUID carId, final String ownerId) {
    final String plate = cars.get(carId, ownerId).details().plate();
    return new ParkingDO(messages.of(plate), cities.list());
  }

  /** From this day on the zone may be out of date. */
  public LocalDate checkAgainFrom(final ParkingZoneDO zone) {
    return cities.checkAgainFrom(zone);
  }
}
