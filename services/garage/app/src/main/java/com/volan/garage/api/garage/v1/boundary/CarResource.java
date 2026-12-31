package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarRequestDO;
import com.volan.garage.generated.contract.garage.v1.CarsApi;
import com.volan.garage.generated.contract.garage.v1.model.AddCar;
import com.volan.garage.generated.contract.garage.v1.model.Car;
import com.volan.garage.generated.contract.garage.v1.model.CarPage;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.time.ZoneOffset;
import org.eclipse.microprofile.jwt.JsonWebToken;

/** Translates between the contract and our own words. It decides nothing. */
@Path(CarResource.PATH)
@RolesAllowed("member")
public class CarResource implements CarsApi {

  static final String PATH = "/garage/v1/cars";

  private final CarBF cars;
  private final JsonWebToken token;
  private final HttpServerResponse response;

  public CarResource(
      final CarBF cars, final JsonWebToken token, final HttpServerResponse response) {
    this.cars = cars;
    this.token = token;
    this.response = response;
  }

  @Override
  @Status(201)
  public Car addCar(final String idempotencyKey, final AddCar request) {
    final var car =
        cars.add(
            new CarRequestDO(ownerId(), idempotencyKey, request.getName(), request.getPlate()));
    response.putHeader(HttpHeaders.LOCATION, PATH + "/" + car.id());
    return toContract(car);
  }

  @Override
  public CarPage listCars(final Long after, final Integer size) {
    final var page = cars.list(ownerId(), after, size);
    return new CarPage()
        .cars(page.cars().stream().map(CarResource::toContract).toList())
        .nextAfter(page.nextAfter());
  }

  /** Not the name of the principal: that can be a mail address, which can change. */
  private String ownerId() {
    return token.getSubject();
  }

  private static Car toContract(final CarBE car) {
    return new Car()
        .carId(car.id())
        .name(car.name())
        .plate(car.plate())
        .createdAt(car.createdAt().atOffset(ZoneOffset.UTC));
  }
}
