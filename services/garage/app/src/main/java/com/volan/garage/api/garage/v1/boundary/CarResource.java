package com.volan.garage.api.garage.v1.boundary;

import com.volan.commons.web.Status;
import com.volan.garage.bm.car.boundary.CarBF;
import com.volan.garage.bm.car.entity.CarBE;
import com.volan.garage.bm.car.entity.CarDetailsDO;
import com.volan.garage.bm.car.entity.CarRequestDO;
import com.volan.garage.bm.car.entity.CarRight;
import com.volan.garage.bm.car.entity.Fuel;
import com.volan.garage.bm.car.entity.ReadableCarDO;
import com.volan.garage.bm.photo.boundary.PhotoBF;
import com.volan.garage.generated.contract.garage.v1.CarsApi;
import com.volan.garage.generated.contract.garage.v1.model.Car;
import com.volan.garage.generated.contract.garage.v1.model.CarAccess;
import com.volan.garage.generated.contract.garage.v1.model.CarDetails;
import com.volan.garage.generated.contract.garage.v1.model.CarPage;
import io.vertx.core.http.HttpServerResponse;
import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.core.HttpHeaders;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.eclipse.microprofile.jwt.JsonWebToken;

/**
 * Translates between the contract and our own words. It decides nothing.
 *
 * <p>The path is empty as in its interface: other tags have paths below a car, and the generator
 * then writes the whole path to each method.
 */
@Path("")
@RolesAllowed("member")
public class CarResource implements CarsApi {

  static final String PATH = "/garage/v1/cars";

  private final CarBF cars;
  private final PhotoBF photos;
  private final JsonWebToken token;
  private final HttpServerResponse response;

  public CarResource(
      final CarBF cars,
      final PhotoBF photos,
      final JsonWebToken token,
      final HttpServerResponse response) {
    this.cars = cars;
    this.photos = photos;
    this.token = token;
    this.response = response;
  }

  @Override
  @Status(201)
  public Car addCar(final String idempotencyKey, final CarDetails request) {
    final var car = cars.add(new CarRequestDO(personId(), idempotencyKey, toDetails(request)));
    response.putHeader(HttpHeaders.LOCATION, PATH + "/" + car.id());
    return toContract(ownersView(car));
  }

  @Override
  public CarPage listCars(final Boolean archived, final Long after, final Integer size) {
    final var page = cars.list(personId(), archived, after, size);
    return new CarPage().cars(toContract(page.cars())).nextAfter(page.nextAfter());
  }

  @Override
  public Car getCar(final UUID carId) {
    return toContract(cars.open(carId, personId()));
  }

  @Override
  public Car changeCar(final UUID carId, final CarDetails request) {
    return toContract(ownersView(cars.change(carId, personId(), toDetails(request))));
  }

  @Override
  public Car archiveCar(final UUID carId) {
    return toContract(ownersView(cars.archive(carId, personId())));
  }

  @Override
  public void restoreCar(final UUID carId) {
    cars.restore(carId, personId());
  }

  /** Not the name of the principal: that can be a mail address, which can change. */
  private String personId() {
    return token.getSubject();
  }

  private static CarDetailsDO toDetails(final CarDetails request) {
    final var fuel = request.getFuel();
    return new CarDetailsDO(
        request.getName(),
        request.getPlate(),
        request.getMakeKey(),
        request.getMake(),
        request.getModelKey(),
        request.getModel(),
        request.getYear(),
        fuel == null ? null : Fuel.valueOf(fuel.name()));
  }

  /** Only the owner adds, changes and archives a car. */
  private static ReadableCarDO ownersView(final CarBE car) {
    return new ReadableCarDO(car, CarRight.OWNER);
  }

  private Car toContract(final ReadableCarDO car) {
    return toContract(List.of(car)).getFirst();
  }

  private List<Car> toContract(final List<ReadableCarDO> found) {
    final var photoIds = photos.idsOf(found.stream().map(one -> one.car().id()).toList());
    return found.stream().map(one -> toContract(one, photoIds.get(one.car().id()))).toList();
  }

  private static Car toContract(final ReadableCarDO readable, final UUID photoId) {
    final var car = readable.car();
    final var details = car.details();
    final var fuel = details.fuel();
    final var archivedAt = car.archivedAt();
    return new Car()
        .carId(car.id())
        .name(details.name())
        .plate(details.plate())
        .makeKey(details.makeKey())
        .make(details.make())
        .modelKey(details.modelKey())
        .model(details.model())
        .year(details.year())
        .fuel(
            fuel == null
                ? null
                : com.volan.garage.generated.contract.garage.v1.model.Fuel.fromValue(fuel.name()))
        .createdAt(car.createdAt().atOffset(ZoneOffset.UTC))
        .archivedAt(archivedAt == null ? null : archivedAt.atOffset(ZoneOffset.UTC))
        .photoId(photoId)
        .access(CarAccess.fromValue(readable.right().name()));
  }
}
