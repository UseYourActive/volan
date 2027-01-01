package com.volan.garage.api.garage.v1.boundary;

import com.volan.garage.bm.parking.boundary.ParkingBF;
import com.volan.garage.bm.parking.entity.ParkingCityDO;
import com.volan.garage.bm.parking.entity.ParkingHoursDO;
import com.volan.garage.bm.parking.entity.ParkingSeasonDO;
import com.volan.garage.bm.parking.entity.ParkingZoneDO;
import com.volan.garage.generated.contract.garage.v1.ParkingApi;
import com.volan.garage.generated.contract.garage.v1.model.Parking;
import com.volan.garage.generated.contract.garage.v1.model.ParkingCity;
import com.volan.garage.generated.contract.garage.v1.model.ParkingHours;
import com.volan.garage.generated.contract.garage.v1.model.ParkingMessageMissing;
import com.volan.garage.generated.contract.garage.v1.model.ParkingSeason;
import com.volan.garage.generated.contract.garage.v1.model.ParkingZone;
import com.volan.garage.generated.contract.garage.v1.model.ParkingZoneKind;
import com.volan.garage.generated.contract.garage.v1.model.Weekday;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import java.time.format.DateTimeFormatter;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path("/garage/v1/cars/{carId}/parking")
@RolesAllowed("member")
public class ParkingResource implements ParkingApi {

  private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");
  private static final DateTimeFormatter DAY_OF_A_YEAR = DateTimeFormatter.ofPattern("MM-dd");

  private final ParkingBF parking;
  private final JsonWebToken token;

  public ParkingResource(final ParkingBF parking, final JsonWebToken token) {
    this.parking = parking;
    this.token = token;
  }

  @Override
  public Parking getParking(final UUID carId) {
    final var found = parking.get(carId, token.getSubject());
    final var missing = found.message().missing();
    return new Parking()
        .message(found.message().text())
        .messageMissing(missing == null ? null : ParkingMessageMissing.fromValue(missing.name()))
        .cities(found.cities().stream().map(this::toContract).toList());
  }

  private ParkingCity toContract(final ParkingCityDO city) {
    return new ParkingCity()
        .key(city.key())
        .nameBg(city.nameBg())
        .nameEn(city.nameEn())
        .zones(city.zones().stream().map(this::toContract).toList());
  }

  private ParkingZone toContract(final ParkingZoneDO zone) {
    return new ParkingZone()
        .kind(ParkingZoneKind.fromValue(zone.kind().name()))
        .number(zone.number())
        .minutesPerMessage(zone.minutesPerMessage())
        .priceCents(zone.priceCents())
        .mostMinutes(zone.mostMinutes())
        .freeOnHolidays(zone.freeOnHolidays())
        .hours(zone.hours().stream().map(ParkingResource::toContract).toList())
        .source(zone.source())
        .checkedOn(zone.checkedOn())
        .checkAgainFrom(parking.checkAgainFrom(zone));
  }

  private static ParkingHours toContract(final ParkingHoursDO hours) {
    return new ParkingHours()
        .days(hours.days().stream().map(day -> Weekday.fromValue(day.name())).toList())
        .opensAt(TIME.format(hours.opensAt()))
        .closesAt(TIME.format(hours.closesAt()))
        .season(hours.season() == null ? null : toContract(hours.season()));
  }

  private static ParkingSeason toContract(final ParkingSeasonDO season) {
    return new ParkingSeason()
        .firstDay(DAY_OF_A_YEAR.format(season.firstDay()))
        .lastDay(DAY_OF_A_YEAR.format(season.lastDay()));
  }
}
